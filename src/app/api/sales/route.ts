import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const shopId = auth.ctx.activeShop.id;
    const paymentMode = req.nextUrl.searchParams.get("paymentMode");
    const sales = await prisma.sale.findMany({
      include: { product: true, customer: true },
      where: {
        shopId,
        ...(paymentMode && paymentMode !== "ALL" ? { paymentMode } : {}),
      },
      orderBy: { soldAt: "desc" },
    });

    return NextResponse.json({ sales });
  } catch (error) {
    console.error("Sales GET error:", error);
    return NextResponse.json({ error: "Failed to fetch sales" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const shopId = auth.ctx.activeShop.id;
    const body = await req.json();
    const quantity = Math.max(1, Math.round(Number(body.quantity ?? 1)));
    const productId = body.productId ? String(body.productId) : null;
    const customerId = body.customerId ? String(body.customerId) : null;

    const product = productId
      ? await prisma.product.findFirst({ where: { id: productId, shopId } })
      : null;

    const itemName =
      String(body.itemName ?? "").trim() || product?.name || "Counter Sale";
    const unitPrice =
      body.unitPrice !== undefined && Number(body.unitPrice) > 0
        ? Number(body.unitPrice)
        : product?.sellingPrice ?? 0;

    const totalAmount =
      body.totalAmount !== undefined && Number(body.totalAmount) > 0
        ? Number(body.totalAmount)
        : unitPrice * quantity;

    if (totalAmount <= 0) {
      return NextResponse.json(
        { error: "Total amount must be greater than 0" },
        { status: 400 }
      );
    }

    const costAmount = product
      ? product.costPrice * quantity
      : Number(body.costAmount ?? totalAmount * 0.6);
    const profitAmount = totalAmount - costAmount;
    const paymentMode = ["UPI", "CASH", "CREDIT"].includes(String(body.paymentMode))
      ? String(body.paymentMode)
      : "UPI";

    const sale = await prisma.$transaction(async (tx) => {
      const created = await tx.sale.create({
        data: {
          shopId,
          invoiceNo: `INV-${Date.now().toString().slice(-6)}`,
          productId: product?.id ?? null,
          itemName,
          quantity,
          unitPrice: totalAmount / quantity,
          totalAmount,
          costAmount,
          profitAmount,
          paymentMode,
          customerId,
          customerName: body.customerName
            ? String(body.customerName).trim()
            : "Walk-in Customer",
          notes: body.notes ? String(body.notes).trim() : null,
        },
      });

      if (product) {
        await tx.product.update({
          where: { id: product.id },
          data: { stockQty: Math.max(0, product.stockQty - quantity) },
        });
      }

      if (paymentMode === "CREDIT" && customerId) {
        const dueDate = new Date();
        dueDate.setDate(dueDate.getDate() + 7);
        await tx.creditLedger.create({
          data: {
            shopId,
            customerId,
            type: "CREDIT_GIVEN",
            amount: totalAmount,
            description: `${quantity}x ${itemName} (${created.invoiceNo})`,
            paymentMode: "UDHAR",
            dueDate,
            status: "OPEN",
          },
        });
      }

      return created;
    });

    return NextResponse.json({ sale }, { status: 201 });
  } catch (error) {
    console.error("Sales POST error:", error);
    return NextResponse.json({ error: "Failed to record sale" }, { status: 500 });
  }
}
