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
    const existing = await prisma.expense.findFirst({ where: { id, shopId } });
    if (!existing) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    }

    const expense = await prisma.expense.update({
      where: { id },
      data: {
        title: body.title !== undefined ? String(body.title).trim() : existing.title,
        category:
          body.category !== undefined ? String(body.category).trim() : existing.category,
        amount:
          body.amount !== undefined ? Math.max(0, Number(body.amount)) : existing.amount,
        paymentMode:
          body.paymentMode !== undefined
            ? String(body.paymentMode).trim()
            : existing.paymentMode,
        vendor:
          body.vendor !== undefined
            ? body.vendor
              ? String(body.vendor).trim()
              : null
            : existing.vendor,
        notes:
          body.notes !== undefined
            ? body.notes
              ? String(body.notes).trim()
              : null
            : existing.notes,
      },
    });

    return NextResponse.json({ expense });
  } catch (error) {
    console.error("Expense PATCH error:", error);
    return NextResponse.json({ error: "Failed to update expense" }, { status: 500 });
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
    const deleted = await prisma.expense.deleteMany({ where: { id, shopId } });
    if (deleted.count === 0) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Expense DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete expense" }, { status: 500 });
  }
}
