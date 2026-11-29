import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const shopId = auth.ctx.activeShop.id;
    const search = req.nextUrl.searchParams.get("q")?.trim();
    const category = req.nextUrl.searchParams.get("category")?.trim();
    const lowStockOnly = req.nextUrl.searchParams.get("lowStock") === "true";

    const products = await prisma.product.findMany({
      where: { shopId },
      orderBy: [{ stockQty: "asc" }, { name: "asc" }],
    });

    const filtered = products.filter((p) => {
      if (category && category !== "ALL" && p.category !== category) return false;
      if (lowStockOnly && p.stockQty > p.lowStockThreshold) return false;
      if (search) {
        const q = search.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (p.supplier ?? "").toLowerCase().includes(q)
        );
      }
      return true;
    });

    return NextResponse.json({ products: filtered });
  } catch (error) {
    console.error("Products GET error:", error);
    return NextResponse.json({ error: "Failed to fetch products" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const shopId = auth.ctx.activeShop.id;
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    if (!name) {
      return NextResponse.json({ error: "Product name is required" }, { status: 400 });
    }

    const sku =
      String(body.sku ?? "").trim() ||
      `SKU-${name.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-4)}`;

    const product = await prisma.product.create({
      data: {
        shopId,
        name,
        sku,
        category: String(body.category ?? "Handicrafts").trim() || "Handicrafts",
        unit: String(body.unit ?? "pcs").trim() || "pcs",
        costPrice: Math.max(0, Number(body.costPrice ?? 0)),
        sellingPrice: Math.max(0, Number(body.sellingPrice ?? 0)),
        stockQty: Math.max(0, Math.round(Number(body.stockQty ?? 0))),
        lowStockThreshold: Math.max(1, Math.round(Number(body.lowStockThreshold ?? 5))),
        supplier: body.supplier ? String(body.supplier).trim() : null,
      },
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    console.error("Products POST error:", error);
    return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
  }
}
