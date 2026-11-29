import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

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
    const existing = await prisma.creditLedger.findFirst({ where: { id, shopId } });
    if (!existing) {
      return NextResponse.json({ error: "Credit entry not found" }, { status: 404 });
    }

    const entry = await prisma.creditLedger.update({
      where: { id },
      data: {
        amount:
          body.amount !== undefined ? Math.max(0, Number(body.amount)) : existing.amount,
        description:
          body.description !== undefined
            ? String(body.description).trim()
            : existing.description,
        status: body.status !== undefined ? String(body.status) : existing.status,
      },
      include: { customer: true },
    });

    return NextResponse.json({ entry });
  } catch (error) {
    console.error("Credits PATCH error:", error);
    return NextResponse.json({ error: "Failed to update credit entry" }, { status: 500 });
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
    const deleted = await prisma.creditLedger.deleteMany({ where: { id, shopId } });
    if (deleted.count === 0) {
      return NextResponse.json({ error: "Credit entry not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Credits DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete credit entry" }, { status: 500 });
  }
}
