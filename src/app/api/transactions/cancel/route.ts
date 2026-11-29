import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import {
  AssistantEntities,
  buildLocalizedReply,
  DetectedLanguage,
  getTtsLocale,
} from "@/lib/assistant-engine";

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const shopId = auth.ctx.activeShop.id;
    const body = await req.json().catch(() => ({}));
    const logId = body.logId ? String(body.logId) : null;
    const detectedLang = (body.detected_language || "en") as DetectedLanguage;

    if (logId) {
      const existing = await prisma.voiceTransactionLog.findFirst({
        where: { id: logId, shopId },
      });
      if (existing && existing.status === "PENDING") {
        await prisma.voiceTransactionLog.update({
          where: { id: logId },
          data: {
            status: "CANCELLED",
            executionBadge: "Cancelled Draft",
            executionDetail: "Cancelled before committing to ledger",
          },
        });
      }
    }

    const emptyEntities = {} as AssistantEntities;
    const msg = buildLocalizedReply(
      detectedLang,
      "NOTE",
      emptyEntities,
      [],
      "cancelled"
    );

    return NextResponse.json({
      status: "CANCELLED",
      reply: msg.reply,
      tts_text: msg.reply,
      tts_locale: getTtsLocale(detectedLang),
    });
  } catch (error) {
    console.error("Transactions cancel error:", error);
    return NextResponse.json(
      { error: "Failed to cancel pending transaction" },
      { status: 500 }
    );
  }
}
