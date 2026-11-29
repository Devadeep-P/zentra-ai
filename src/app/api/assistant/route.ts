import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import {
  AssistantEntities,
  entitiesToParsedPayload,
  processMultilingualUtterance,
} from "@/lib/assistant-engine";

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const shopId = auth.ctx.activeShop.id;
    const contentType = req.headers.get("content-type") || "";
    let transcript = "";
    let audioBase64: string | undefined;
    let mimeType: string | undefined;
    let preferredLanguage = "auto";
    let pendingLogId: string | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      transcript = String(formData.get("transcript") ?? "").trim();
      preferredLanguage = String(formData.get("language") ?? "auto");
      pendingLogId = formData.get("pendingLogId")
        ? String(formData.get("pendingLogId"))
        : null;
      const audioFile = formData.get("audio");
      if (audioFile && typeof audioFile === "object" && "arrayBuffer" in audioFile) {
        const buffer = Buffer.from(await audioFile.arrayBuffer());
        if (buffer.length > 0) {
          audioBase64 = buffer.toString("base64");
          mimeType = (audioFile as File).type || "audio/webm";
        }
      }
    } else {
      const body = await req.json();
      transcript = String(body.transcript ?? "").trim();
      audioBase64 = body.audioBase64 ? String(body.audioBase64) : undefined;
      mimeType = body.mimeType ? String(body.mimeType) : undefined;
      preferredLanguage = String(body.language ?? "auto");
      pendingLogId = body.pendingLogId ? String(body.pendingLogId) : null;
    }

    if (!transcript && !audioBase64) {
      return NextResponse.json(
        { error: "Provide speech audio or transcript text" },
        { status: 400 }
      );
    }

    let pendingEntities: Partial<AssistantEntities> | null = null;
    let pendingIntent: string | null = null;
    let existingLog = null;

    if (pendingLogId) {
      existingLog = await prisma.voiceTransactionLog.findFirst({
        where: { id: pendingLogId, shopId },
      });
      if (existingLog && existingLog.status === "PENDING") {
        pendingIntent = existingLog.detectedIntent;
        try {
          const parsed = JSON.parse(existingLog.parsedPayload);
          pendingEntities = parsed.entities ?? parsed;
          // Anchor language from the first utterance of this conversation slot
          if (parsed.detected_language && preferredLanguage === "auto") {
            preferredLanguage = parsed.detected_language;
          }
        } catch {
          pendingEntities = null;
        }
      }
    }

    const result = await processMultilingualUtterance({
      shopId,
      transcript,
      audioBase64,
      mimeType,
      preferredLanguage,
      pendingEntities,
      pendingIntent,
    });

    const parsedPayload = {
      ...entitiesToParsedPayload(result.intent, result.entities, result.transcript),
      entities: result.entities,
      detected_language: result.detected_language,
      tts_locale: result.tts_locale,
      missing_fields: result.missing_fields,
      reply: result.reply,
      followup_prompt: result.followup_prompt,
    };

    // For QUERY, return immediate answer without creating a pending transaction
    if (result.intent === "QUERY") {
      return NextResponse.json({
        ...result,
        pendingLogId: null,
        requiresConfirmation: false,
      });
    }

    const combinedTranscript =
      existingLog && existingLog.status === "PENDING"
        ? `${existingLog.rawTranscript} • ${result.transcript}`
        : result.transcript;

    const logData = {
      shopId,
      rawTranscript: combinedTranscript,
      detectedIntent: result.intent,
      parsedPayload: JSON.stringify(parsedPayload),
      summaryText: combinedTranscript,
      executionBadge:
        result.missing_fields.length > 0
          ? "Needs Details"
          : result.execution_badge,
      executionDetail:
        result.missing_fields.length > 0
          ? `Missing: ${result.missing_fields.join(", ")}`
          : `Ready (${result.detected_language.toUpperCase()}) • Awaiting confirmation`,
      amount: result.entities.amount ?? null,
      status: "PENDING",
      detectedLanguage: result.detected_language,
      source: audioBase64 ? "Voice Audio" : "Voice",
    };

    const log =
      existingLog && existingLog.status === "PENDING"
        ? await prisma.voiceTransactionLog.update({
            where: { id: existingLog.id },
            data: logData,
          })
        : await prisma.voiceTransactionLog.create({
            data: logData,
          });

    return NextResponse.json({
      ...result,
      pendingLogId: log.id,
      log,
      requiresConfirmation: true,
    });
  } catch (error) {
    console.error("Assistant POST error:", error);
    return NextResponse.json(
      { error: "Failed to process voice assistant request" },
      { status: 500 }
    );
  }
}
