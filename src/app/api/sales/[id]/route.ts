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
    const existing = await prisma.sale.findFirst({ where: { id, shopId } });
    if (!existing) {
      return NextResponse.json({ error: "Sale not found" }, { status: 404 });
    }

    const totalAmount =
      body.totalAmount !== undefined
        ? Math.max(0, Number(body.totalAmount))
        : existing.totalAmount;
    const costAmount =
      body.costAmount !== undefined
        ? Math.max(0, Number(body.costAmount))
        : existing.costAmount;

    const sale = await prisma.sale.update({
      where: { id },
      data: {
        itemName:
          body.itemName !== undefined ? String(body.itemName).trim() : existing.itemName,
        totalAmount,
        costAmount,
        profitAmount: totalAmount - costAmount,
        paymentMode:
          body.paymentMode !== undefined ? String(body.paymentMode) : existing.paymentMode,
        customerName:
          body.customerName !== undefined
            ? String(body.customerName).trim()
            : existing.customerName,
        notes: body.notes !== undefined ? String(body.notes).trim() : existing.notes,
      },
    });

    return NextResponse.json({ sale });
  } catch (error) {
    console.error("Sale PATCH error:", error);
    return NextResponse.json({ error: "Failed to update sale" }, { status: 500 });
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
    const existing = await prisma.sale.findFirst({ where: { id, shopId } });
    if (!existing) {
      return NextResponse.json({ error: "Sale not found" }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.sale.delete({ where: { id } });
      if (existing.productId) {
        const prod = await tx.product.findUnique({
          where: { id: existing.productId },
        });
        if (prod) {
          await tx.product.update({
            where: { id: prod.id },
            data: { stockQty: prod.stockQty + existing.quantity },
          });
        }
      }
    });

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Sale DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete sale" }, { status: 500 });
  }
}
