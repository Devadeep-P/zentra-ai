import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import {
  AssistantEntities,
  buildLocalizedReply,
  computeMissingFields,
  DetectedLanguage,
  entitiesToParsedPayload,
  getTtsLocale,
} from "@/lib/assistant-engine";
import { executeParsedVoiceAction, VoiceIntent } from "@/lib/voice-engine";

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const requestedShopId = body.shopId ? String(body.shopId) : null;
    const targetShop = requestedShopId
      ? auth.ctx.shops.find((s) => s.id === requestedShopId) ?? auth.ctx.activeShop
      : auth.ctx.activeShop;
    const shopId = targetShop.id;

    const logId = body.logId ? String(body.logId) : null;

    const existing = logId
      ? await prisma.voiceTransactionLog.findFirst({ where: { id: logId, shopId } })
      : null;

    if (existing && existing.status === "CONFIRMED") {
      return NextResponse.json({
        status: "CONFIRMED",
        deduplicated: true,
        log: existing,
        reply: "This transaction is already confirmed.",
        tts_text: "This transaction is already confirmed.",
        tts_locale: getTtsLocale((existing.detectedLanguage as DetectedLanguage) || "en"),
        detected_language: existing.detectedLanguage || "en",
      });
    }

    let storedParsed: Record<string, unknown> = {};
    if (existing?.parsedPayload) {
      try {
        storedParsed = JSON.parse(existing.parsedPayload);
      } catch {
        storedParsed = {};
      }
    }

    const storedEntities = (storedParsed.entities ?? {}) as Partial<AssistantEntities>;
    const overrides = (body.entities ?? {}) as Partial<AssistantEntities>;

    const intent = (
      body.intent ||
      existing?.detectedIntent ||
      "SALE"
    ) as VoiceIntent;

    const detectedLang = (
      body.detected_language ||
      (storedParsed.detected_language as string | undefined) ||
      "en"
    ) as DetectedLanguage;

    const rawTranscript =
      String(body.transcript ?? existing?.rawTranscript ?? "").trim() ||
      "Confirmed transaction";

    const entities: AssistantEntities = {
      product_name:
        overrides.product_name ??
        body.itemName ??
        storedEntities.product_name ??
        (storedParsed.itemName as string | undefined) ??
        null,
      product_id:
        overrides.product_id ??
        body.productId ??
        storedEntities.product_id ??
        (storedParsed.productId as string | undefined) ??
        null,
      quantity:
        body.quantity !== undefined
          ? Number(body.quantity)
          : overrides.quantity ??
            storedEntities.quantity ??
            (storedParsed.quantity as number | undefined) ??
            1,
      unit: overrides.unit ?? storedEntities.unit ?? "pcs",
      amount:
        body.amount !== undefined && body.amount !== null && body.amount !== ""
          ? Number(body.amount)
          : overrides.amount ??
            storedEntities.amount ??
            existing?.amount ??
            null,
      customer_name:
        overrides.customer_name ??
        body.customerName ??
        storedEntities.customer_name ??
        (storedParsed.customerName as string | undefined) ??
        null,
      customer_id:
        overrides.customer_id ??
        body.customerId ??
        storedEntities.customer_id ??
        (storedParsed.customerId as string | undefined) ??
        null,
      payment_mode:
        (overrides.payment_mode ??
          body.paymentMode ??
          storedEntities.payment_mode ??
          (storedParsed.paymentMode as AssistantEntities["payment_mode"]) ??
          "UPI") as AssistantEntities["payment_mode"],
      credit_type:
        (overrides.credit_type ??
          body.creditType ??
          storedEntities.credit_type ??
          "CREDIT_GIVEN") as AssistantEntities["credit_type"],
      expense_category:
        (overrides.expense_category ??
          body.expenseCategory ??
          storedEntities.expense_category ??
          "OTHER") as AssistantEntities["expense_category"],
      stock_delta:
        overrides.stock_delta ??
        (body.stockDelta !== undefined ? Number(body.stockDelta) : null) ??
        storedEntities.stock_delta ??
        0,
      title: overrides.title ?? body.title ?? storedEntities.title ?? rawTranscript.slice(0, 64),
    };

    const missingFields = computeMissingFields(intent, entities);
    if (missingFields.length > 0) {
      const followup = buildLocalizedReply(
        detectedLang,
        intent,
        entities,
        missingFields,
        "preview"
      );

      const draftPayload = {
        ...entitiesToParsedPayload(intent, entities, rawTranscript),
        entities,
        detected_language: detectedLang,
        missing_fields: missingFields,
      };

      const pendingLog = existing
        ? await prisma.voiceTransactionLog.update({
            where: { id: existing.id },
            data: {
              rawTranscript,
              detectedIntent: intent,
              parsedPayload: JSON.stringify(draftPayload),
              amount: entities.amount ?? null,
              status: "PENDING",
              executionBadge: "Needs Details",
              executionDetail: `Missing: ${missingFields.join(", ")}`,
            },
          })
        : await prisma.voiceTransactionLog.create({
            data: {
              shopId,
              rawTranscript,
              detectedIntent: intent,
              parsedPayload: JSON.stringify(draftPayload),
              summaryText: rawTranscript,
              amount: entities.amount ?? null,
              status: "PENDING",
              executionBadge: "Needs Details",
              executionDetail: `Missing: ${missingFields.join(", ")}`,
              detectedLanguage: detectedLang,
              source: "Voice",
            },
          });

      return NextResponse.json(
        {
          status: "NEEDS_FOLLOWUP",
          missing_fields: missingFields,
          followup_prompt: followup.followupPrompt,
          reply: followup.reply,
          tts_text: followup.followupPrompt || followup.reply,
          tts_locale: getTtsLocale(detectedLang),
          detected_language: detectedLang,
          entities,
          log: pendingLog,
        },
        { status: 200 }
      );
    }

    // Short-window duplicate submission guard (10s) for identical confirmed transactions
    if (!body.allowDuplicate) {
      const windowStart = new Date(Date.now() - 10_000);
      const recentDuplicate = await prisma.voiceTransactionLog.findFirst({
        where: {
          shopId,
          status: "CONFIRMED",
          rawTranscript,
          detectedIntent: intent,
          amount: entities.amount ?? undefined,
          createdAt: { gte: windowStart },
        },
        orderBy: { createdAt: "desc" },
      });
      if (recentDuplicate) {
        return NextResponse.json({
          status: "CONFIRMED",
          deduplicated: true,
          log: recentDuplicate,
          reply: "Duplicate transaction ignored — already saved seconds ago.",
          tts_text: "Duplicate transaction ignored.",
          tts_locale: getTtsLocale(detectedLang),
          detected_language: detectedLang,
          entities,
        });
      }
    }

    const parsedPayload = entitiesToParsedPayload(intent, entities, rawTranscript);
    const exec = await executeParsedVoiceAction(parsedPayload, rawTranscript, shopId);

    const savedPayload = {
      ...parsedPayload,
      entities,
      detected_language: detectedLang,
    };

    const confirmedLog = existing
      ? await prisma.voiceTransactionLog.update({
          where: { id: existing.id },
          data: {
            rawTranscript,
            detectedIntent: intent,
            parsedPayload: JSON.stringify(savedPayload),
            summaryText: rawTranscript,
            executionBadge: exec.executionBadge,
            executionDetail: exec.executionDetail,
            amount: exec.amount,
            status: "CONFIRMED",
            detectedLanguage: detectedLang,
            linkedEntityType: exec.linkedEntityType,
            linkedEntityId: exec.linkedEntityId,
            undoPayload: exec.undoPayload,
          },
        })
      : await prisma.voiceTransactionLog.create({
          data: {
            shopId,
            rawTranscript,
            detectedIntent: intent,
            parsedPayload: JSON.stringify(savedPayload),
            summaryText: rawTranscript,
            executionBadge: exec.executionBadge,
            executionDetail: exec.executionDetail,
            amount: exec.amount,
            status: "CONFIRMED",
            detectedLanguage: detectedLang,
            linkedEntityType: exec.linkedEntityType,
            linkedEntityId: exec.linkedEntityId,
            undoPayload: exec.undoPayload,
            source: "Voice",
          },
        });

    const confirmation = buildLocalizedReply(
      detectedLang,
      intent,
      entities,
      [],
      "confirmed"
    );

    return NextResponse.json({
      status: "CONFIRMED",
      log: confirmedLog,
      reply: confirmation.reply,
      tts_text: confirmation.reply,
      tts_locale: getTtsLocale(detectedLang),
      detected_language: detectedLang,
      entities,
    });
  } catch (error) {
    console.error("Transactions confirm error:", error);
    return NextResponse.json(
      { error: "Failed to confirm voice transaction" },
      { status: 500 }
    );
  }
}
