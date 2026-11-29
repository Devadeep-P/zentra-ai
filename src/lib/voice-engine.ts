import { prisma } from "./prisma";

export type VoiceIntent =
  | "SALE"
  | "CREDIT"
  | "EXPENSE"
  | "INVENTORY"
  | "NOTE"
  | "RECORD_SALE"
  | "RECORD_EXPENSE"
  | "ADD_CREDIT"
  | "RECORD_REPAYMENT"
  | "ADD_INVENTORY"
  | "CHECK_REPORT"
  | "UNCLEAR";

export function normalizeVoiceIntent(
  intent: string,
  creditType?: string | null
): "SALE" | "CREDIT" | "EXPENSE" | "INVENTORY" | "NOTE" {
  switch (intent) {
    case "RECORD_SALE":
    case "SALE":
      return "SALE";
    case "RECORD_EXPENSE":
    case "EXPENSE":
      return "EXPENSE";
    case "ADD_CREDIT":
    case "RECORD_REPAYMENT":
    case "CREDIT":
      return "CREDIT";
    case "ADD_INVENTORY":
    case "INVENTORY":
      return "INVENTORY";
    default:
      if (creditType === "PAYMENT_RECEIVED" || creditType === "CREDIT_GIVEN") {
        return intent === "NOTE" ? "NOTE" : "CREDIT";
      }
      return "NOTE";
  }
}

export interface ParsedVoicePayload {
  intent: VoiceIntent;
  itemName?: string;
  productId?: string | null;
  quantity?: number;
  amount?: number | null;
  paymentMode?: "UPI" | "CASH" | "CREDIT" | "BANK" | "UDHAR";
  customerName?: string | null;
  customerId?: string | null;
  creditType?: "CREDIT_GIVEN" | "PAYMENT_RECEIVED";
  expenseCategory?:
    | "INVENTORY_RESTOCK"
    | "RENT"
    | "UTILITIES"
    | "SALARY"
    | "PACKAGING"
    | "TRANSPORT"
    | "OTHER";
  stockDelta?: number;
  title?: string;
  description?: string;
}

function extractAmount(text: string): number | null {
  const rsMatch = text.match(/(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/i);
  if (rsMatch) {
    const val = Number(rsMatch[1].replace(/,/g, ""));
    if (!Number.isNaN(val) && val > 0) return val;
  }
  const forMatch = text.match(/(?:for|of|worth|amount)\s+([\d,]+(?:\.\d{1,2})?)/i);
  if (forMatch) {
    const val = Number(forMatch[1].replace(/,/g, ""));
    if (!Number.isNaN(val) && val > 0) return val;
  }
  const numTokens = text.match(/\b\d{2,6}(?:,\d{3})*(?:\.\d{1,2})?\b/g);
  if (numTokens && numTokens.length > 0) {
    const largest = Math.max(...numTokens.map((t) => Number(t.replace(/,/g, ""))));
    if (!Number.isNaN(largest) && largest > 0) return largest;
  }
  return null;
}

function extractQuantity(text: string, amount: number | null): number {
  const qtyMatch = text.match(
    /(?:sold|sell|add|added|restock|received|got|bought|took|of)\s+(\d+)\b/i
  );
  if (qtyMatch) {
    const q = Number(qtyMatch[1]);
    if (!Number.isNaN(q) && q > 0 && q !== amount && q < 1000) return q;
  }
  const unitMatch = text.match(
    /\b(\d+)\s*(?:pcs|pc|pieces|sets|set|mtrs|meters|meter|shawl|shawls|diya|diyas|candle|candles|mat|mats|plaque|plaques)\b/i
  );
  if (unitMatch) {
    const q = Number(unitMatch[1]);
    if (!Number.isNaN(q) && q > 0 && q !== amount) return q;
  }
  return 1;
}

function detectPaymentMode(text: string): "UPI" | "CASH" | "CREDIT" | "BANK" {
  if (/\bupi|gpay|phonepe|paytm|online\b/i.test(text)) return "UPI";
  if (/\bbank|neft|rtgs|card\b/i.test(text)) return "BANK";
  if (/\budhar|khata|credit|later\b/i.test(text)) return "CREDIT";
  if (/\bcash|till|drawer\b/i.test(text)) return "CASH";
  return "UPI";
}

function detectIntent(text: string): VoiceIntent {
  const lower = text.toLowerCase();
  if (
    /\b(udhar|khata|credit|bakaya|owe|owes|due|settled|repaid|payment from)\b/.test(
      lower
    ) &&
    !/\bsold\b/.test(lower)
  ) {
    return "CREDIT";
  }
  if (
    /\b(expense|spent|paid for|rent|bill|electricity|wifi|freight|transport|tea|packaging|salary|vendor)\b/.test(
      lower
    )
  ) {
    return "EXPENSE";
  }
  if (
    /\b(restock|godown|stock|inventory|how much|left|arrived|skeins|reorder|received stock)\b/.test(
      lower
    )
  ) {
    return "INVENTORY";
  }
  if (/\b(sold|sale|bought|billed|order|checkout|took)\b/.test(lower)) {
    if (/\budhar|khata\b/.test(lower)) return "CREDIT";
    return "SALE";
  }
  return "NOTE";
}

function detectExpenseCategory(
  text: string
): ParsedVoicePayload["expenseCategory"] {
  const lower = text.toLowerCase();
  if (/rent|lease/.test(lower)) return "RENT";
  if (/electricity|power|wifi|internet|water|bill/.test(lower)) return "UTILITIES";
  if (/salary|staff|wages/.test(lower)) return "SALARY";
  if (/box|boxes|tape|wrap|bag|packaging/.test(lower)) return "PACKAGING";
  if (/freight|cargo|auto|transport|delivery/.test(lower)) return "TRANSPORT";
  if (/restock|yarn|weaver|wholesale|material/.test(lower)) return "INVENTORY_RESTOCK";
  return "OTHER";
}

export async function parseVoiceTranscript(
  rawTranscript: string,
  shopId: string
): Promise<ParsedVoicePayload> {
  const text = rawTranscript.trim();
  const intent = detectIntent(text);
  const amount = extractAmount(text);
  const quantity = extractQuantity(text, amount);
  const paymentMode = detectPaymentMode(text);

  const [products, customers] = await Promise.all([
    prisma.product.findMany({ where: { shopId } }),
    prisma.customer.findMany({ where: { shopId } }),
  ]);

  const lower = text.toLowerCase();

  const matchedProduct = products.find((p) => {
    const words = p.name
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 3);
    return words.some((w) => lower.includes(w.replace(/s$/, "")));
  });

  const matchedCustomer = customers.find((c) => {
    const first = c.name.toLowerCase().split(/\s+/)[0];
    const last = c.name.toLowerCase().split(/\s+/).slice(-1)[0];
    return (
      lower.includes(c.name.toLowerCase()) ||
      (first.length > 2 && lower.includes(first)) ||
      (last.length > 3 && lower.includes(last))
    );
  });

  let extractedCustomerName = matchedCustomer?.name ?? null;
  if (!extractedCustomerName) {
    const forToMatch = text.match(
      /(?:to|for|from)\s+([A-Z][a-z]+(?:\s+(?:ji|Mehta|Sharma|Verma|Kapoor|Malhotra|[A-Z][a-z]+))?)/
    );
    if (forToMatch) {
      extractedCustomerName = forToMatch[1].trim();
    }
  }

  if (intent === "SALE") {
    const computedAmount =
      amount ?? (matchedProduct ? matchedProduct.sellingPrice * quantity : 0);
    return {
      intent: "SALE",
      itemName: matchedProduct?.name ?? "Counter Handicraft Sale",
      productId: matchedProduct?.id ?? null,
      quantity,
      amount: computedAmount,
      paymentMode: paymentMode === "BANK" ? "UPI" : paymentMode,
      customerName: extractedCustomerName ?? "Walk-in Customer",
      customerId: matchedCustomer?.id ?? null,
      description: text,
    };
  }

  if (intent === "CREDIT") {
    const isPayment = /\b(settled|paid back|received|collected|returned)\b/i.test(text);
    return {
      intent: "CREDIT",
      customerName: extractedCustomerName ?? "Walk-in Khata Customer",
      customerId: matchedCustomer?.id ?? null,
      creditType: isPayment ? "PAYMENT_RECEIVED" : "CREDIT_GIVEN",
      amount: amount ?? (matchedProduct ? matchedProduct.sellingPrice * quantity : 500),
      paymentMode: isPayment ? (paymentMode === "CREDIT" ? "UPI" : paymentMode) : "UDHAR",
      description: text,
    };
  }

  if (intent === "EXPENSE") {
    return {
      intent: "EXPENSE",
      title: text.slice(0, 64),
      expenseCategory: detectExpenseCategory(text),
      amount: amount ?? 0,
      paymentMode: paymentMode === "CREDIT" ? "CASH" : paymentMode,
      description: text,
    };
  }

  if (intent === "INVENTORY") {
    const isAdd = /\b(add|added|restock|received|arrived|bought)\b/i.test(text);
    return {
      intent: "INVENTORY",
      itemName: matchedProduct?.name ?? "Godown Inventory",
      productId: matchedProduct?.id ?? null,
      stockDelta: isAdd ? quantity : 0,
      amount: amount ?? null,
      description: text,
    };
  }

  return {
    intent: "NOTE",
    title: "Shopkeeper Voice Memo",
    amount,
    description: text,
  };
}

export async function executeParsedVoiceAction(
  payload: ParsedVoicePayload,
  rawTranscript: string,
  shopId: string
) {
  const normIntent = normalizeVoiceIntent(payload.intent, payload.creditType);
  return prisma.$transaction(async (tx) => {
    if (normIntent === "SALE") {
      const amount = Number(payload.amount ?? 0);
      const quantity = Math.max(1, Number(payload.quantity ?? 1));
      const product = payload.productId
        ? await tx.product.findFirst({ where: { id: payload.productId, shopId } })
        : null;

      const unitPrice =
        quantity > 0 && amount > 0 ? amount / quantity : product?.sellingPrice ?? 0;
      const totalAmount = amount > 0 ? amount : unitPrice * quantity;
      const costAmount = product ? product.costPrice * quantity : totalAmount * 0.58;
      const profitAmount = totalAmount - costAmount;

      const invoiceNo = `INV-${Date.now().toString().slice(-6)}`;

      const sale = await tx.sale.create({
        data: {
          shopId,
          invoiceNo,
          productId: product?.id ?? null,
          itemName: payload.itemName || product?.name || "Counter Sale",
          quantity,
          unitPrice,
          totalAmount,
          costAmount,
          profitAmount,
          paymentMode:
            payload.paymentMode === "CASH" || payload.paymentMode === "CREDIT"
              ? payload.paymentMode
              : "UPI",
          customerId: payload.customerId ?? null,
          customerName: payload.customerName || "Walk-in Customer",
          notes: rawTranscript,
        },
      });

      let stockDeducted = 0;
      if (product) {
        stockDeducted = Math.min(product.stockQty, quantity);
        await tx.product.update({
          where: { id: product.id },
          data: { stockQty: Math.max(0, product.stockQty - quantity) },
        });
      }

      return {
        executionBadge: "Auto-Logged Sale",
        executionDetail: `${product ? `Stock (-${quantity}) • ` : ""}Added to ${sale.paymentMode} collection (₹${totalAmount.toLocaleString("en-IN")})`,
        amount: totalAmount,
        linkedEntityType: "SALE",
        linkedEntityId: sale.id,
        undoPayload: JSON.stringify({
          saleId: sale.id,
          productId: product?.id ?? null,
          quantityDeducted: stockDeducted,
        }),
      };
    }

    if (normIntent === "CREDIT") {
      const amount = Math.max(0, Number(payload.amount ?? 0));
      let customerId = payload.customerId ?? null;
      const customerName = payload.customerName || "Khata Customer";

      if (!customerId) {
        const existing = await tx.customer.findFirst({
          where: { shopId, name: { contains: customerName } },
        });
        if (existing) {
          customerId = existing.id;
        } else {
          const created = await tx.customer.create({
            data: { shopId, name: customerName, notes: "Created via Voice Khata" },
          });
          customerId = created.id;
        }
      }

      const creditType =
        payload.intent === "RECORD_REPAYMENT" || payload.creditType === "PAYMENT_RECEIVED"
          ? "PAYMENT_RECEIVED"
          : "CREDIT_GIVEN";
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + 7);

      const credit = await tx.creditLedger.create({
        data: {
          shopId,
          customerId,
          type: creditType,
          amount,
          description: payload.description || rawTranscript,
          paymentMode: creditType === "PAYMENT_RECEIVED" ? "UPI" : "UDHAR",
          dueDate: creditType === "CREDIT_GIVEN" ? dueDate : null,
          status: creditType === "PAYMENT_RECEIVED" ? "SETTLED" : "OPEN",
        },
      });

      return {
        executionBadge: "Udhar / Khata Ledger",
        executionDetail: `${customerName} • ${creditType === "PAYMENT_RECEIVED" ? "Payment Received" : "Credit Added"} (₹${amount.toLocaleString("en-IN")})`,
        amount,
        linkedEntityType: "CREDIT",
        linkedEntityId: credit.id,
        undoPayload: JSON.stringify({ creditId: credit.id }),
      };
    }

    if (normIntent === "EXPENSE") {
      const amount = Math.max(0, Number(payload.amount ?? 0));
      const expense = await tx.expense.create({
        data: {
          shopId,
          title: payload.title || rawTranscript.slice(0, 60),
          category: payload.expenseCategory || "OTHER",
          amount,
          paymentMode:
            payload.paymentMode === "UPI" || payload.paymentMode === "BANK"
              ? payload.paymentMode
              : "CASH",
          notes: rawTranscript,
        },
      });

      return {
        executionBadge: "Expense Logged",
        executionDetail: `${expense.category} • ${expense.paymentMode} (-₹${amount.toLocaleString("en-IN")})`,
        amount,
        linkedEntityType: "EXPENSE",
        linkedEntityId: expense.id,
        undoPayload: JSON.stringify({ expenseId: expense.id }),
      };
    }

    if (normIntent === "INVENTORY") {
      const delta = Number(payload.stockDelta ?? 0);
      if (payload.productId && delta !== 0) {
        const product = await tx.product.findFirst({ where: { id: payload.productId, shopId } });
        if (product) {
          const updatedQty = Math.max(0, product.stockQty + delta);
          await tx.product.update({
            where: { id: product.id },
            data: { stockQty: updatedQty },
          });
          return {
            executionBadge: "Inventory Updated",
            executionDetail: `${product.name}: ${product.stockQty} → ${updatedQty} ${product.unit}`,
            amount: payload.amount ?? null,
            linkedEntityType: "PRODUCT",
            linkedEntityId: product.id,
            undoPayload: JSON.stringify({
              productId: product.id,
              previousQty: product.stockQty,
            }),
          };
        }
      }

      const product = payload.productId
        ? await tx.product.findFirst({ where: { id: payload.productId, shopId } })
        : null;

      return {
        executionBadge: "Stock Check & Alert",
        executionDetail: product
          ? `${product.name} in godown: ${product.stockQty} ${product.unit} remaining`
          : "Saved godown inventory note",
        amount: payload.amount ?? null,
        linkedEntityType: product ? "PRODUCT" : null,
        linkedEntityId: product?.id ?? null,
        undoPayload: null,
      };
    }

    return {
      executionBadge: "Vyapar Voice Memo",
      executionDetail: "Saved & indexed for daily shop checklist",
      amount: payload.amount ?? null,
      linkedEntityType: null,
      linkedEntityId: null,
      undoPayload: null,
    };
  });
}

export async function reverseLinkedVoiceAction(
  linkedEntityType: string | null,
  undoPayloadJson: string | null
) {
  if (!linkedEntityType || !undoPayloadJson) return;
  let undoData: Record<string, unknown>;
  try {
    undoData = JSON.parse(undoPayloadJson);
  } catch {
    return;
  }

  await prisma.$transaction(async (tx) => {
    if (linkedEntityType === "SALE" && typeof undoData.saleId === "string") {
      const existingSale = await tx.sale.findUnique({ where: { id: undoData.saleId } });
      if (existingSale) {
        await tx.sale.delete({ where: { id: existingSale.id } });
      }
      if (
        typeof undoData.productId === "string" &&
        typeof undoData.quantityDeducted === "number" &&
        undoData.quantityDeducted > 0
      ) {
        const prod = await tx.product.findUnique({ where: { id: undoData.productId } });
        if (prod) {
          await tx.product.update({
            where: { id: prod.id },
            data: { stockQty: prod.stockQty + undoData.quantityDeducted },
          });
        }
      }
    } else if (linkedEntityType === "CREDIT" && typeof undoData.creditId === "string") {
      await tx.creditLedger.deleteMany({ where: { id: undoData.creditId } });
    } else if (linkedEntityType === "EXPENSE" && typeof undoData.expenseId === "string") {
      await tx.expense.deleteMany({ where: { id: undoData.expenseId } });
    } else if (
      linkedEntityType === "PRODUCT" &&
      typeof undoData.productId === "string" &&
      typeof undoData.previousQty === "number"
    ) {
      await tx.product.updateMany({
        where: { id: undoData.productId },
        data: { stockQty: undoData.previousQty },
      });
    }
  });
}
