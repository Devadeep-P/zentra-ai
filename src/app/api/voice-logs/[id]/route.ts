import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import {
  executeParsedVoiceAction,
  ParsedVoicePayload,
  parseVoiceTranscript,
  reverseLinkedVoiceAction,
} from "@/lib/voice-engine";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const shopId = auth.ctx.activeShop.id;
    const { id } = await context.params;
    const body = await req.json();
    const action = String(body.action ?? "correct");

    const existing = await prisma.voiceTransactionLog.findFirst({ where: { id, shopId } });
    if (!existing) {
      return NextResponse.json({ error: "Voice log not found" }, { status: 404 });
    }

    if (action === "undo") {
      if (existing.status === "UNDONE") {
        return NextResponse.json({ log: existing });
      }
      await reverseLinkedVoiceAction(
        existing.linkedEntityType,
        existing.undoPayload
      );
      const updated = await prisma.voiceTransactionLog.update({
        where: { id },
        data: {
          status: "UNDONE",
          executionBadge: "Undone & Reversed",
          executionDetail: "Linked ledger / stock entry reversed",
          linkedEntityId: null,
          undoPayload: null,
        },
      });
      return NextResponse.json({ log: updated });
    }

    if (action === "confirm") {
      if (existing.status === "CONFIRMED") {
        return NextResponse.json({ log: existing });
      }
      let payload: ParsedVoicePayload;
      try {
        payload = JSON.parse(existing.parsedPayload);
      } catch {
        payload = await parseVoiceTranscript(existing.rawTranscript, shopId);
      }
      const exec = await executeParsedVoiceAction(payload, existing.rawTranscript, shopId);
      const updated = await prisma.voiceTransactionLog.update({
        where: { id },
        data: {
          status: "CONFIRMED",
          executionBadge: exec.executionBadge,
          executionDetail: exec.executionDetail,
          amount: exec.amount,
          linkedEntityType: exec.linkedEntityType,
          linkedEntityId: exec.linkedEntityId,
          undoPayload: exec.undoPayload,
        },
      });
      return NextResponse.json({ log: updated });
    }

    // Correction flow: reverse old side effect if any, re-parse/override, and re-execute
    await reverseLinkedVoiceAction(
      existing.linkedEntityType,
      existing.undoPayload
    );

    const nextTranscript = body.rawTranscript
      ? String(body.rawTranscript).trim()
      : existing.rawTranscript;

    const reparsed = await parseVoiceTranscript(nextTranscript, shopId);
    if (body.intent) reparsed.intent = body.intent;
    if (body.amount !== undefined && body.amount !== null && body.amount !== "") {
      reparsed.amount = Number(body.amount);
    }
    if (body.paymentMode) reparsed.paymentMode = body.paymentMode;
    if (body.customerName) reparsed.customerName = body.customerName;

    const exec = await executeParsedVoiceAction(reparsed, nextTranscript, shopId);

    const updated = await prisma.voiceTransactionLog.update({
      where: { id },
      data: {
        rawTranscript: nextTranscript,
        summaryText: nextTranscript,
        detectedIntent: reparsed.intent,
        parsedPayload: JSON.stringify(reparsed),
        status: "CORRECTED",
        executionBadge: `${exec.executionBadge} (Corrected)`,
        executionDetail: exec.executionDetail,
        amount: exec.amount,
        linkedEntityType: exec.linkedEntityType,
        linkedEntityId: exec.linkedEntityId,
        undoPayload: exec.undoPayload,
      },
    });

    return NextResponse.json({ log: updated });
  } catch (error) {
    console.error("VoiceLogs PATCH error:", error);
    return NextResponse.json({ error: "Failed to update voice log" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const shopId = auth.ctx.activeShop.id;
    const { id } = await context.params;
    const existing = await prisma.voiceTransactionLog.findFirst({ where: { id, shopId } });
    if (existing && existing.status !== "UNDONE") {
      await reverseLinkedVoiceAction(
        existing.linkedEntityType,
        existing.undoPayload
      );
    }
    await prisma.voiceTransactionLog.deleteMany({ where: { id, shopId } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("VoiceLogs DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete voice log" }, { status: 500 });
  }
}
