import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import {
  executeParsedVoiceAction,
  parseVoiceTranscript,
} from "@/lib/voice-engine";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const shopId = auth.ctx.activeShop.id;
    const intent = req.nextUrl.searchParams.get("intent");
    const status = req.nextUrl.searchParams.get("status");

    const logs = await prisma.voiceTransactionLog.findMany({
      where: {
        shopId,
        ...(intent && intent !== "ALL" ? { detectedIntent: intent } : {}),
        ...(status && status !== "ALL" ? { status } : {}),
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ logs });
  } catch (error) {
    console.error("VoiceLogs GET error:", error);
    return NextResponse.json({ error: "Failed to fetch voice logs" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const shopId = auth.ctx.activeShop.id;
    const body = await req.json();
    const rawTranscript = String(body.rawTranscript ?? "").trim();
    if (!rawTranscript) {
      return NextResponse.json(
        { error: "Transcript text is required" },
        { status: 400 }
      );
    }

    const autoConfirm = body.autoConfirm !== false;
    const parsed = await parseVoiceTranscript(rawTranscript, shopId);

    // Allow manual override fields from UI confirmation sheet
    if (body.intent) parsed.intent = body.intent;
    if (body.amount !== undefined && body.amount !== null) {
      parsed.amount = Number(body.amount);
    }
    if (body.paymentMode) parsed.paymentMode = body.paymentMode;
    if (body.customerName) parsed.customerName = body.customerName;

    if (body.previewOnly) {
      return NextResponse.json({ parsed });
    }

    if (autoConfirm) {
      const exec = await executeParsedVoiceAction(parsed, rawTranscript, shopId);
      const log = await prisma.voiceTransactionLog.create({
        data: {
          shopId,
          rawTranscript,
          detectedIntent: parsed.intent,
          parsedPayload: JSON.stringify(parsed),
          summaryText: rawTranscript,
          executionBadge: exec.executionBadge,
          executionDetail: exec.executionDetail,
          amount: exec.amount,
          status: "CONFIRMED",
          linkedEntityType: exec.linkedEntityType,
          linkedEntityId: exec.linkedEntityId,
          undoPayload: exec.undoPayload,
          detectedLanguage: body.detectedLanguage ?? body.detected_language ?? "en",
          source: body.source ? String(body.source) : "Voice",
        },
      });
      return NextResponse.json({ log, parsed }, { status: 201 });
    }

    const log = await prisma.voiceTransactionLog.create({
      data: {
        shopId,
        rawTranscript,
        detectedIntent: parsed.intent,
        parsedPayload: JSON.stringify(parsed),
        summaryText: rawTranscript,
        executionBadge: "Pending Confirmation",
        executionDetail: `Detected ${parsed.intent} • Tap Confirm to apply to ledger`,
        amount: parsed.amount ?? null,
        status: "PENDING",
        detectedLanguage: body.detectedLanguage ?? body.detected_language ?? "en",
        source: body.source ? String(body.source) : "Voice",
      },
    });

    return NextResponse.json({ log, parsed }, { status: 201 });
  } catch (error) {
    console.error("VoiceLogs POST error:", error);
    return NextResponse.json({ error: "Failed to log voice note" }, { status: 500 });
  }
}
