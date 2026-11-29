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

    const existing = await prisma.product.findFirst({ where: { id, shopId } });
    if (!existing) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const nextStock =
      typeof body.stockDelta === "number"
        ? Math.max(0, existing.stockQty + Math.round(body.stockDelta))
        : body.stockQty !== undefined
        ? Math.max(0, Math.round(Number(body.stockQty)))
        : existing.stockQty;

    const product = await prisma.product.update({
      where: { id },
      data: {
        name: body.name !== undefined ? String(body.name).trim() : existing.name,
        category:
          body.category !== undefined ? String(body.category).trim() : existing.category,
        unit: body.unit !== undefined ? String(body.unit).trim() : existing.unit,
        costPrice:
          body.costPrice !== undefined
            ? Math.max(0, Number(body.costPrice))
            : existing.costPrice,
        sellingPrice:
          body.sellingPrice !== undefined
            ? Math.max(0, Number(body.sellingPrice))
            : existing.sellingPrice,
        stockQty: nextStock,
        lowStockThreshold:
          body.lowStockThreshold !== undefined
            ? Math.max(1, Math.round(Number(body.lowStockThreshold)))
            : existing.lowStockThreshold,
        supplier:
          body.supplier !== undefined
            ? body.supplier
              ? String(body.supplier).trim()
              : null
            : existing.supplier,
      },
    });

    return NextResponse.json({ product });
  } catch (error) {
    console.error("Product PATCH error:", error);
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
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
    const deleted = await prisma.product.deleteMany({ where: { id, shopId } });
    if (deleted.count === 0) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Product DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete product" }, { status: 500 });
  }
}
