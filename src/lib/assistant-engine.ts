import { prisma } from "./prisma";
import { ParsedVoicePayload, VoiceIntent } from "./voice-engine";

export type DetectedLanguage = "te" | "hi" | "en" | "hinglish" | "tenglish";

export interface AssistantEntities {
  product_name: string | null;
  product_id: string | null;
  quantity: number | null;
  unit: string | null;
  amount: number | null;
  customer_name: string | null;
  customer_id: string | null;
  payment_mode: "UPI" | "CASH" | "CREDIT" | "BANK" | "UDHAR" | null;
  credit_type: "CREDIT_GIVEN" | "PAYMENT_RECEIVED" | null;
  expense_category:
    | "INVENTORY_RESTOCK"
    | "RENT"
    | "UTILITIES"
    | "SALARY"
    | "PACKAGING"
    | "TRANSPORT"
    | "OTHER"
    | null;
  stock_delta: number | null;
  title: string | null;
}

export type CanonicalIntent =
  | "RECORD_SALE"
  | "RECORD_EXPENSE"
  | "ADD_CREDIT"
  | "RECORD_REPAYMENT"
  | "ADD_INVENTORY"
  | "CHECK_REPORT"
  | "UNCLEAR";

export function toCanonicalIntent(
  intent: VoiceIntent | "QUERY",
  creditType?: string | null
): CanonicalIntent {
  switch (intent) {
    case "SALE":
    case "RECORD_SALE":
      return "RECORD_SALE";
    case "EXPENSE":
    case "RECORD_EXPENSE":
      return "RECORD_EXPENSE";
    case "CREDIT":
    case "ADD_CREDIT":
      return creditType === "PAYMENT_RECEIVED" ? "RECORD_REPAYMENT" : "ADD_CREDIT";
    case "RECORD_REPAYMENT":
      return "RECORD_REPAYMENT";
    case "INVENTORY":
    case "ADD_INVENTORY":
      return "ADD_INVENTORY";
    case "QUERY":
    case "CHECK_REPORT":
      return "CHECK_REPORT";
    default:
      return "UNCLEAR";
  }
}

export interface AssistantResponsePayload {
  transcript: string;
  detected_language: DetectedLanguage;
  tts_locale: "te-IN" | "hi-IN" | "en-IN";
  intent: VoiceIntent | "QUERY";
  canonical_intent: CanonicalIntent;
  entities: AssistantEntities;
  missing_fields: string[];
  reply: string;
  assistant_reply: string;
  followup_prompt: string | null;
  tts_text: string;
  summary_text: string;
  execution_badge: string;
  provider: "gemini" | "local-multilingual";
}

export function getTtsLocale(lang: DetectedLanguage): "te-IN" | "hi-IN" | "en-IN" {
  if (lang === "te" || lang === "tenglish") return "te-IN";
  if (lang === "hi" || lang === "hinglish") return "hi-IN";
  return "en-IN";
}

export function detectLanguageFromText(text: string): DetectedLanguage {
  if (/[\u0C00-\u0C7F]/.test(text)) return "te";
  if (/[\u0900-\u097F]/.test(text)) return "hi";

  const lower = text.toLowerCase();
  const tenglishHits = [
    "ammanu",
    "ammesanu",
    "ammamu",
    "konnanu",
    "karchu",
    "kharchu",
    "appu",
    "rupailu",
    "rupayalu",
    "entha",
    "undi",
    "undhi",
    "teesukunna",
    "icchanu",
    "istunna",
    "garu",
    "okka",
    "rendu",
    "moodu",
    "nalugu",
    "aidu",
    "samanlu",
  ];
  if (tenglishHits.some((w) => new RegExp(`\\b${w}\\b`, "i").test(lower))) {
    return "tenglish";
  }

  const hinglishHits = [
    "becha",
    "beche",
    "bechi",
    "kharida",
    "liya",
    "diya",
    "udhar",
    "bakaya",
    "kharch",
    "kharcha",
    "kitna",
    "bacha",
    "rupaiye",
    "rupaye",
    "rupees",
    "nagad",
    "godam",
    "maal",
    "bhai",
    "ji",
    "ka",
    "ki",
    "ko",
    "se",
    "mein",
  ];
  const hinglishCount = hinglishHits.filter((w) =>
    new RegExp(`\\b${w}\\b`, "i").test(lower)
  ).length;
  if (hinglishCount >= 2 || /\b(becha|beche|kharcha|kitna|nagad|godam)\b/i.test(lower)) {
    return "hinglish";
  }

  return "en";
}

const WORD_NUMBERS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  ek: 1,
  do: 2,
  teen: 3,
  char: 4,
  paanch: 5,
  panch: 5,
  chhe: 6,
  saat: 7,
  aath: 8,
  nau: 9,
  das: 10,
  okka: 1,
  okati: 1,
  rendu: 2,
  moodu: 3,
  nalugu: 4,
  aidu: 5,
  aru: 6,
  edu: 7,
  enimidi: 8,
  tommidi: 9,
  padi: 10,
};

function extractNumberWords(text: string): number | null {
  const lower = text.toLowerCase();
  for (const [word, val] of Object.entries(WORD_NUMBERS)) {
    if (new RegExp(`\\b${word}\\b`, "i").test(lower)) return val;
  }
  return null;
}

function extractAmount(text: string): number | null {
  const currencyMatch = text.match(
    /(?:₹|rs\.?|inr|rupees?|rupaye|rupailu|rupayalu)\s*([\d,]+(?:\.\d{1,2})?)/i
  );
  if (currencyMatch) {
    const val = Number(currencyMatch[1].replace(/,/g, ""));
    if (!Number.isNaN(val) && val > 0) return val;
  }
  const suffixCurrencyMatch = text.match(
    /([\d,]+(?:\.\d{1,2})?)\s*(?:₹|rs\.?|inr|rupees?|rupaye|rupailu|rupayalu|రూపాయలు|రూపాయలకు|\/-)/i
  );
  if (suffixCurrencyMatch) {
    const val = Number(suffixCurrencyMatch[1].replace(/,/g, ""));
    if (!Number.isNaN(val) && val > 0) return val;
  }
  const forMatch = text.match(/(?:for|of|worth|ki|ke|ku|ki\s+ammanu)\s+([\d,]+)/i);
  if (forMatch) {
    const val = Number(forMatch[1].replace(/,/g, ""));
    if (!Number.isNaN(val) && val > 0) return val;
  }
  const allNums = text.match(/\b\d{2,6}(?:,\d{3})*\b/g);
  if (allNums && allNums.length > 0) {
    const largest = Math.max(...allNums.map((n) => Number(n.replace(/,/g, ""))));
    if (largest >= 20) return largest;
  }
  return null;
}

function extractQuantity(text: string, amount: number | null): number | null {
  const unitMatch = text.match(
    /\b(\d+)\s*(?:pcs|pc|pieces|sets|set|mtrs|meters|meter|shawl|shawls|diya|diyas|candle|candles|mat|mats|plaque|plaques|skeins)\b/i
  );
  if (unitMatch) {
    const q = Number(unitMatch[1]);
    if (q > 0 && q !== amount && q < 1000) return q;
  }
  const verbMatch = text.match(
    /(?:sold|sell|becha|beche|ammanu|ammesanu|add|restock|received|took|bought|teeskunna)\s+(\d+)\b/i
  );
  if (verbMatch) {
    const q = Number(verbMatch[1]);
    if (q > 0 && q !== amount && q < 1000) return q;
  }
  const wordNum = extractNumberWords(text);
  if (wordNum) return wordNum;

  const smallDigits = text.match(/\b(\d{1,2})\b/g);
  if (smallDigits) {
    for (const d of smallDigits) {
      const n = Number(d);
      if (n > 0 && n < 50 && n !== amount) return n;
    }
  }
  return null;
}

function detectIntentMultilingual(text: string): VoiceIntent | "QUERY" {
  const lower = text.toLowerCase();
  if (
    /\b(how much|kitna|entha|summary|profit|total sales|left in godown|stock check|ఎంత|कितना)\b/i.test(
      lower
    ) &&
    !/\b(sold|becha|ammanu|add|udhar|appu|expense|kharch)\b/i.test(lower)
  ) {
    return "QUERY";
  }
  if (
    /\b(udhar|khata|credit|bakaya|appu|baaki|settled|repaid|vasool|payment from|అప్పు|ఖాతా|उधार|खाता|बकाया)\b/i.test(
      lower
    ) &&
    !/\b(sold|becha|ammanu)\b/i.test(lower)
  ) {
    return "CREDIT";
  }
  if (
    /\b(expense|spent|paid for|rent|bill|electricity|wifi|freight|transport|tea|packaging|salary|kharch|kharcha|karchu|kharchu|ఖర్చు|खर्च|खर्चा)\b/i.test(
      lower
    )
  ) {
    return "EXPENSE";
  }
  if (
    /\b(restock|godown|godam|stock|inventory|arrived|skeins|reorder|స్టాక్|గోడౌన్|स्टॉक|गोदाम)\b/i.test(
      lower
    )
  ) {
    return "INVENTORY";
  }
  if (
    /\b(sold|sell|sale|bought|billed|order|checkout|took|becha|beche|bech|ammanu|ammesanu|ammamu|బేచా|బెచే|बेचा|बेचे)\b/i.test(
      lower
    ) ||
    /అమ్మాను|అమ్మేశాను|అమ్మాం|కొన్నాను|అమ్మడం/.test(lower)
  ) {
    if (/\b(udhar|khata|appu)\b/i.test(lower)) return "CREDIT";
    return "SALE";
  }
  return "NOTE";
}

function detectPaymentModeMultilingual(
  text: string
): "UPI" | "CASH" | "CREDIT" | "BANK" | null {
  if (/\b(upi|gpay|phonepe|paytm|online|qr)\b/i.test(text)) return "UPI";
  if (/\b(cash|nagad|till|drawer|dabbulu|నగదు|नकद)\b/i.test(text)) return "CASH";
  if (/\b(udhar|khata|credit|appu|later|అప్పు|उधार)\b/i.test(text)) return "CREDIT";
  if (/\b(bank|neft|rtgs|card)\b/i.test(text)) return "BANK";
  return null;
}

export function computeMissingFields(
  intent: VoiceIntent | "QUERY",
  entities: AssistantEntities
): string[] {
  const missing: string[] = [];
  if (intent === "SALE") {
    if (!entities.amount || entities.amount <= 0) missing.push("amount");
    if (!entities.quantity || entities.quantity <= 0) missing.push("quantity");
  } else if (intent === "CREDIT") {
    if (!entities.amount || entities.amount <= 0) missing.push("amount");
    if (!entities.customer_name) missing.push("customer_name");
  } else if (intent === "EXPENSE") {
    if (!entities.amount || entities.amount <= 0) missing.push("amount");
  } else if (intent === "INVENTORY") {
    if (!entities.product_id && !entities.product_name) missing.push("product_name");
  }
  return missing;
}

export function buildLocalizedReply(
  lang: DetectedLanguage,
  intent: VoiceIntent | "QUERY",
  entities: AssistantEntities,
  missingFields: string[],
  mode: "preview" | "confirmed" | "cancelled" = "preview"
): { reply: string; followupPrompt: string | null } {
  const amtText = entities.amount ? `₹${entities.amount.toLocaleString("en-IN")}` : "";
  const itemText = entities.product_name || entities.title || "item";
  const custText = entities.customer_name || "customer";

  if (mode === "cancelled") {
    if (lang === "te") {
      return { reply: "సరే అండీ, ఈ ఎంట్రీని రద్దు చేశాను.", followupPrompt: null };
    }
    if (lang === "tenglish") {
      return { reply: "Sare andi, ee entry cancel chesanu.", followupPrompt: null };
    }
    if (lang === "hi") {
      return { reply: "ठीक है, मैंने यह एंट्री रद्द कर दी है।", followupPrompt: null };
    }
    if (lang === "hinglish") {
      return { reply: "Theek hai ji, yeh entry cancel kar di hai.", followupPrompt: null };
    }
    return { reply: "Okay, I cancelled this pending draft.", followupPrompt: null };
  }

  if (missingFields.length > 0) {
    const needsAmount = missingFields.includes("amount");
    const needsQty = missingFields.includes("quantity");
    const needsCustomer = missingFields.includes("customer_name");
    const needsProduct = missingFields.includes("product_name");

    if (lang === "te") {
      const q = needsAmount
        ? `${itemText} మొత్తం ఎంత రూపాయలు అయ్యిందో చెప్పండి?`
        : needsQty
        ? `ఎన్ని ${entities.unit || "పీసులు"} అమ్మామో చెప్పండి?`
        : needsCustomer
        ? "ఏ కస్టమర్ ఖాతాలో రాయాలో పేరు చెప్పండి?"
        : "ఏ ప్రోడక్ట్ స్టాక్ చూడాలో చెప్పండి?";
      return { reply: q, followupPrompt: q };
    }
    if (lang === "tenglish") {
      const q = needsAmount
        ? `${itemText} amount entha aindo cheppandi?`
        : needsQty
        ? `Enni ${entities.unit || "pieces"} ammaro cheppandi?`
        : needsCustomer
        ? "Ee khata entry ye customer peru meeda veyyali?"
        : "Ye product stock check cheyalo cheppandi?";
      return { reply: q, followupPrompt: q };
    }
    if (lang === "hi") {
      const q = needsAmount
        ? `${itemText} की कुल रकम कितने रुपये हुई?`
        : needsQty
        ? `कितने ${entities.unit || "पीस"} बिके, कृपया बताएं?`
        : needsCustomer
        ? "यह उधार किस ग्राहक के नाम लिखना है?"
        : "किस सामान का स्टॉक देखना है?";
      return { reply: q, followupPrompt: q };
    }
    if (lang === "hinglish") {
      const q = needsAmount
        ? `${itemText} ka total amount kitne rupaye hua?`
        : needsQty
        ? `Kitne ${entities.unit || "pieces"} beche, bataiye?`
        : needsCustomer
        ? "Yeh udhar kis customer ke naam likhna hai?"
        : "Kis product ka stock check ya update karna hai?";
      return { reply: q, followupPrompt: q };
    }

    const q = needsAmount
      ? `What was the total amount in ₹ for ${itemText}?`
      : needsQty
      ? `How many ${entities.unit || "units"} of ${itemText}?`
      : needsCustomer
      ? "Which customer name should I record this Khata entry under?"
      : "Which product would you like to check or restock?";
    return { reply: q, followupPrompt: q };
  }

  if (mode === "confirmed") {
    if (lang === "te") {
      const msg =
        intent === "SALE"
          ? `${itemText} ${amtText} సేల్ ఖాతాలో నమోదు చేశాను.`
          : intent === "CREDIT"
          ? `${custText} ఖాతాలో ${amtText} అప్పు నమోదు చేశాను.`
          : intent === "EXPENSE"
          ? `${amtText} ఖర్చు నమోదు చేశాను.`
          : `వివరాలు సేవ్ చేశాను.`;
      return { reply: msg, followupPrompt: null };
    }
    if (lang === "tenglish") {
      const msg =
        intent === "SALE"
          ? `${itemText} ${amtText} sale confirm chesanu, stock update aindi.`
          : intent === "CREDIT"
          ? `${custText} khata lo ${amtText} record chesanu.`
          : intent === "EXPENSE"
          ? `${amtText} kharchu log chesanu.`
          : `Record save chesanu andi.`;
      return { reply: msg, followupPrompt: null };
    }
    if (lang === "hi") {
      const msg =
        intent === "SALE"
          ? `${itemText} की ${amtText} बिक्री दर्ज हो गई और स्टॉक अपडेट हो गया।`
          : intent === "CREDIT"
          ? `${custText} के खाते में ${amtText} की एंट्री दर्ज हो गई।`
          : intent === "EXPENSE"
          ? `${amtText} का खर्च सफलतापूर्वक दर्ज हो गया।`
          : `आपकी एंट्री सेव हो गई है।`;
      return { reply: msg, followupPrompt: null };
    }
    if (lang === "hinglish") {
      const msg =
        intent === "SALE"
          ? `${itemText} ka ${amtText} sale save ho gaya aur stock update ho gaya.`
          : intent === "CREDIT"
          ? `${custText} ke khata mein ${amtText} update ho gaya.`
          : intent === "EXPENSE"
          ? `${amtText} ka kharch log ho gaya hai.`
          : `Entry save ho gayi hai ji.`;
      return { reply: msg, followupPrompt: null };
    }

    const msg =
      intent === "SALE"
        ? `Confirmed sale of ${entities.quantity ?? 1} ${itemText} for ${amtText} (${entities.payment_mode || "UPI"}).`
        : intent === "CREDIT"
        ? `Recorded ${amtText} Khata entry for ${custText}.`
        : intent === "EXPENSE"
        ? `Logged ${amtText} expense under ${entities.expense_category || "OTHER"}.`
        : `Saved and updated your shop record.`;
    return { reply: msg, followupPrompt: null };
  }

  // Preview ready to confirm
  if (lang === "te") {
    return {
      reply: `${itemText} ${amtText} వివరాలు సిద్ధంగా ఉన్నాయి. నిర్ధారించాలా?`,
      followupPrompt: null,
    };
  }
  if (lang === "tenglish") {
    return {
      reply: `${itemText} ${amtText} details ready unnai. Confirm cheyamantara?`,
      followupPrompt: null,
    };
  }
  if (lang === "hi") {
    return {
      reply: `${itemText} (${amtText}) की एंट्री तैयार है। क्या मैं इसे सेव कर दूँ?`,
      followupPrompt: null,
    };
  }
  if (lang === "hinglish") {
    return {
      reply: `${itemText} (${amtText}) ki entry ready hai. Confirm kar doon?`,
      followupPrompt: null,
    };
  }
  return {
    reply: `Ready to log ${intent.toLowerCase()} ${amtText ? `for ${amtText}` : ""}. Review and confirm below.`,
    followupPrompt: null,
  };
}

export function entitiesToParsedPayload(
  intent: VoiceIntent | "QUERY",
  entities: AssistantEntities,
  rawTranscript: string
): ParsedVoicePayload {
  const safeIntent: VoiceIntent = intent === "QUERY" ? "NOTE" : intent;
  return {
    intent: safeIntent,
    itemName: entities.product_name ?? undefined,
    productId: entities.product_id ?? null,
    quantity: entities.quantity ?? 1,
    amount: entities.amount ?? 0,
    paymentMode: entities.payment_mode ?? "UPI",
    customerName: entities.customer_name ?? null,
    customerId: entities.customer_id ?? null,
    creditType: entities.credit_type ?? "CREDIT_GIVEN",
    expenseCategory: entities.expense_category ?? "OTHER",
    stockDelta: entities.stock_delta ?? 0,
    title: entities.title ?? rawTranscript.slice(0, 64),
    description: rawTranscript,
  };
}

function getBadgeForIntent(intent: VoiceIntent | "QUERY"): string {
  switch (intent) {
    case "SALE":
      return "Auto-Logged Sale";
    case "CREDIT":
      return "Udhar / Khata Ledger";
    case "EXPENSE":
      return "Expense Logged";
    case "INVENTORY":
      return "Stock Check & Alert";
    case "QUERY":
      return "Vyapar AI Answer";
    default:
      return "Vyapar Voice Memo";
  }
}

async function callGeminiAssistant(params: {
  transcript?: string;
  audioBase64?: string;
  mimeType?: string;
  preferredLanguage?: string;
  pendingEntities?: Partial<AssistantEntities> | null;
  pendingIntent?: string | null;
  catalogSummary: string;
  customerNames: string;
}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const systemInstruction = `You are ZENTRA AI, a multilingual voice shopkeeping assistant for an Indian merchant ("Sharma Handloom & Crafts").
You understand Telugu, Hindi, English, Hinglish, and Tenglish speech seamlessly.
Catalog SKUs: ${params.catalogSummary}
Known Customers: ${params.customerNames}
${
  params.pendingIntent
    ? `Active Pending Draft Intent: ${params.pendingIntent}. Existing slots: ${JSON.stringify(
        params.pendingEntities
      )}. Merge the user's new utterance into these slots.`
    : ""
}

Extract:
- transcript: exact or cleaned speech transcript
- detected_language: one of "te", "hi", "en", "hinglish", "tenglish"
- intent: one of "SALE", "CREDIT", "EXPENSE", "INVENTORY", "NOTE", "QUERY"
- entities: product_name, quantity, unit, amount (number in INR), customer_name, payment_mode ("UPI"|"CASH"|"CREDIT"|"BANK"|"UDHAR"), credit_type ("CREDIT_GIVEN"|"PAYMENT_RECEIVED"), expense_category ("INVENTORY_RESTOCK"|"RENT"|"UTILITIES"|"SALARY"|"PACKAGING"|"TRANSPORT"|"OTHER"), stock_delta, title
- missing_fields: list any required field missing for the intent (e.g. ["amount"] or ["quantity"] or ["customer_name"])
- reply: concise conversational reply in the user's detected language
- followup_prompt: natural follow-up question in the user's detected language if missing_fields is non-empty, otherwise null.`;

  const parts: Record<string, unknown>[] = [{ text: systemInstruction }];
  if (params.audioBase64 && params.mimeType) {
    parts.push({
      inlineData: {
        mimeType: params.mimeType,
        data: params.audioBase64,
      },
    });
  }
  if (params.transcript) {
    parts.push({
      text: `User utterance (hint language: ${params.preferredLanguage || "auto"}): "${params.transcript}"`,
    });
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    }),
  });

  if (!res.ok) {
    console.warn("Gemini API returned non-OK:", res.status);
    return null;
  }

  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) return null;

  try {
    return JSON.parse(rawText);
  } catch {
    return null;
  }
}

export async function processMultilingualUtterance(input: {
  shopId: string;
  transcript?: string;
  audioBase64?: string;
  mimeType?: string;
  preferredLanguage?: string;
  pendingEntities?: Partial<AssistantEntities> | null;
  pendingIntent?: string | null;
}): Promise<AssistantResponsePayload> {
  const [products, customers] = await Promise.all([
    prisma.product.findMany({ where: { shopId: input.shopId } }),
    prisma.customer.findMany({ where: { shopId: input.shopId } }),
  ]);

  const catalogSummary = products
    .map((p) => `${p.name} (₹${p.sellingPrice}/${p.unit}, stock:${p.stockQty})`)
    .join("; ");
  const customerNames = customers.map((c) => c.name).join(", ");

  const geminiResult = await callGeminiAssistant({
    ...input,
    catalogSummary,
    customerNames,
  });

  const transcript =
    String(geminiResult?.transcript || input.transcript || "").trim() ||
    "Voice transaction note";

  // Anchor language from prior slot context when no Gemini and preferredLanguage is explicit
  const anchoredLanguage: DetectedLanguage | null =
    !geminiResult &&
    input.preferredLanguage &&
    ["te", "hi", "hinglish", "tenglish"].includes(input.preferredLanguage)
      ? (input.preferredLanguage as DetectedLanguage)
      : null;

  const detectedLanguage: DetectedLanguage =
    geminiResult?.detected_language &&
    ["te", "hi", "en", "hinglish", "tenglish"].includes(geminiResult.detected_language)
      ? geminiResult.detected_language
      : anchoredLanguage ?? detectLanguageFromText(transcript);

  const rawIntent = geminiResult?.intent || input.pendingIntent || detectIntentMultilingual(transcript);
  const intent: VoiceIntent | "QUERY" = [
    "SALE",
    "CREDIT",
    "EXPENSE",
    "INVENTORY",
    "NOTE",
    "QUERY",
  ].includes(rawIntent)
    ? rawIntent
    : "NOTE";

  const lower = transcript.toLowerCase();
  const extractedAmount = extractAmount(transcript);
  const extractedQty = extractQuantity(transcript, extractedAmount);
  const extractedMode = detectPaymentModeMultilingual(transcript);

  const gEnt = geminiResult?.entities ?? {};
  const prev = input.pendingEntities ?? {};

  // Match catalog product
  const searchProductName = String(gEnt.product_name || prev.product_name || "");
  const matchedProduct =
    products.find(
      (p) =>
        searchProductName &&
        p.name.toLowerCase().includes(searchProductName.toLowerCase())
    ) ||
    products.find((p) => {
      const words = p.name
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length > 3);
      return words.some((w) => lower.includes(w.replace(/s$/, "")));
    }) ||
    (prev.product_id ? products.find((p) => p.id === prev.product_id) : undefined);

  // Match customer
  const searchCustName = String(gEnt.customer_name || prev.customer_name || "");
  const matchedCustomer =
    customers.find(
      (c) =>
        searchCustName &&
        c.name.toLowerCase().includes(searchCustName.toLowerCase())
    ) ||
    customers.find((c) => {
      const first = c.name.toLowerCase().split(/\s+/)[0];
      const last = c.name.toLowerCase().split(/\s+/).slice(-1)[0];
      return (
        lower.includes(c.name.toLowerCase()) ||
        (first.length > 2 && lower.includes(first)) ||
        (last.length > 3 && lower.includes(last))
      );
    });

  let fallbackCustomerName: string | null =
    matchedCustomer?.name ?? (gEnt.customer_name || prev.customer_name || null);
  if (!fallbackCustomerName) {
    const custMatch = transcript.match(
      /(?:to|for|from|garu|ko|ki)\s+([A-Z][a-z]+(?:\s+(?:ji|garu|Mehta|Sharma|Verma|Kapoor|Malhotra))?)/
    );
    if (custMatch) fallbackCustomerName = custMatch[1].trim();
  }

  const resolvedQty =
    (typeof gEnt.quantity === "number" && gEnt.quantity > 0 ? gEnt.quantity : null) ??
    extractedQty ??
    (typeof prev.quantity === "number" && prev.quantity > 0 ? prev.quantity : null) ??
    (matchedProduct && extractedAmount ? 1 : null);

  let resolvedAmount =
    (typeof gEnt.amount === "number" && gEnt.amount > 0 ? gEnt.amount : null) ??
    extractedAmount ??
    (typeof prev.amount === "number" && prev.amount > 0 ? prev.amount : null);

  if (!resolvedAmount && intent === "SALE" && matchedProduct && resolvedQty) {
    resolvedAmount = matchedProduct.sellingPrice * resolvedQty;
  }

  const isCreditPayment = /\b(settled|paid back|received|collected|returned|diya wapas|iccharu)\b/i.test(
    lower
  );

  const entities: AssistantEntities = {
    product_name:
      matchedProduct?.name ??
      gEnt.product_name ??
      prev.product_name ??
      (intent === "SALE" ? "Counter Sale Item" : null),
    product_id: matchedProduct?.id ?? prev.product_id ?? null,
    quantity: resolvedQty,
    unit: gEnt.unit ?? matchedProduct?.unit ?? prev.unit ?? "pcs",
    amount: resolvedAmount,
    customer_name:
      fallbackCustomerName ?? (intent === "SALE" ? "Walk-in Customer" : null),
    customer_id: matchedCustomer?.id ?? prev.customer_id ?? null,
    payment_mode:
      gEnt.payment_mode ??
      extractedMode ??
      prev.payment_mode ??
      (intent === "CREDIT" ? "UDHAR" : intent === "EXPENSE" ? "CASH" : "UPI"),
    credit_type:
      gEnt.credit_type ??
      prev.credit_type ??
      (isCreditPayment ? "PAYMENT_RECEIVED" : "CREDIT_GIVEN"),
    expense_category: gEnt.expense_category ?? prev.expense_category ?? "OTHER",
    stock_delta:
      typeof gEnt.stock_delta === "number"
        ? gEnt.stock_delta
        : /\b(restock|arrived|add|added|jod)\b/i.test(lower)
        ? resolvedQty ?? 1
        : prev.stock_delta ?? 0,
    title: gEnt.title ?? prev.title ?? transcript.slice(0, 64),
  };

  // Handle QUERY intent with live shop summary
  if (intent === "QUERY") {
    let queryReply = "";
    if (matchedProduct) {
      queryReply =
        detectedLanguage === "te" || detectedLanguage === "tenglish"
          ? `${matchedProduct.name} స్టాక్ లో ${matchedProduct.stockQty} ${matchedProduct.unit} ఉన్నాయి (ధర ₹${matchedProduct.sellingPrice}).`
          : detectedLanguage === "hi" || detectedLanguage === "hinglish"
          ? `${matchedProduct.name} के ${matchedProduct.stockQty} ${matchedProduct.unit} गोदाम में बचे हैं (कीमत ₹${matchedProduct.sellingPrice})।`
          : `${matchedProduct.name} has ${matchedProduct.stockQty} ${matchedProduct.unit} remaining in stock at ₹${matchedProduct.sellingPrice} each.`;
    } else {
      const [salesAgg, expAgg] = await Promise.all([
        prisma.sale.aggregate({
          where: { shopId: input.shopId },
          _sum: { totalAmount: true, profitAmount: true },
          _count: true,
        }),
        prisma.expense.aggregate({
          where: { shopId: input.shopId },
          _sum: { amount: true },
        }),
      ]);
      const rev = salesAgg._sum.totalAmount ?? 0;
      const net = (salesAgg._sum.profitAmount ?? 0) - (expAgg._sum.amount ?? 0);
      queryReply =
        detectedLanguage === "te" || detectedLanguage === "tenglish"
          ? `మొత్తం సేల్స్ ₹${rev.toLocaleString("en-IN")}, నికర లాభం ₹${net.toLocaleString("en-IN")}.`
          : detectedLanguage === "hi" || detectedLanguage === "hinglish"
          ? `कुल बिक्री ₹${rev.toLocaleString("en-IN")} और शुद्ध मुनाफ़ा ₹${net.toLocaleString("en-IN")} है।`
          : `Total sales are ₹${rev.toLocaleString("en-IN")} across ${salesAgg._count} bills, with net profit of ₹${net.toLocaleString("en-IN")}.`;
    }

    const qReply = geminiResult?.reply || queryReply;
    return {
      transcript,
      detected_language: detectedLanguage,
      tts_locale: getTtsLocale(detectedLanguage),
      intent: "QUERY",
      canonical_intent: "CHECK_REPORT",
      entities,
      missing_fields: [],
      reply: qReply,
      assistant_reply: qReply,
      followup_prompt: null,
      tts_text: qReply,
      summary_text: queryReply,
      execution_badge: getBadgeForIntent("QUERY"),
      provider: geminiResult ? "gemini" : "local-multilingual",
    };
  }

  const missingFields =
    Array.isArray(geminiResult?.missing_fields) && geminiResult.missing_fields.length > 0
      ? geminiResult.missing_fields.filter((f: string) => {
          if (f === "amount" && entities.amount && entities.amount > 0) return false;
          if (f === "quantity" && entities.quantity && entities.quantity > 0) return false;
          if (f === "customer_name" && entities.customer_name) return false;
          if (f === "product_name" && (entities.product_name || entities.product_id))
            return false;
          return true;
        })
      : computeMissingFields(intent, entities);

  const localized = buildLocalizedReply(
    detectedLanguage,
    intent,
    entities,
    missingFields,
    "preview"
  );

  const reply = geminiResult?.reply || localized.reply;
  const followupPrompt =
    missingFields.length > 0
      ? geminiResult?.followup_prompt || localized.followupPrompt || reply
      : null;

  return {
    transcript,
    detected_language: detectedLanguage,
    tts_locale: getTtsLocale(detectedLanguage),
    intent,
    canonical_intent: toCanonicalIntent(intent, entities.credit_type),
    entities,
    missing_fields: missingFields,
    reply,
    assistant_reply: followupPrompt || reply,
    followup_prompt: followupPrompt,
    tts_text: followupPrompt || reply,
    summary_text: transcript,
    execution_badge: getBadgeForIntent(intent),
    provider: geminiResult ? "gemini" : "local-multilingual",
  };
}
