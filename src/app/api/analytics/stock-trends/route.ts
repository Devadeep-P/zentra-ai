import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const shopId = auth.ctx.activeShop.id;

    const [products, sales] = await Promise.all([
      prisma.product.findMany({ where: { shopId }, orderBy: { stockQty: "asc" } }),
      prisma.sale.findMany({ where: { shopId } }),
    ]);

    const soldQtyByProduct = new Map<string, number>();
    for (const s of sales) {
      if (s.productId) {
        soldQtyByProduct.set(
          s.productId,
          (soldQtyByProduct.get(s.productId) ?? 0) + s.quantity
        );
      }
    }

    const totalCostValue = products.reduce(
      (sum, p) => sum + p.stockQty * p.costPrice,
      0
    );
    const totalRetailValue = products.reduce(
      (sum, p) => sum + p.stockQty * p.sellingPrice,
      0
    );
    const lowStockItems = products.filter((p) => p.stockQty <= p.lowStockThreshold);
    const healthyItems = products.filter((p) => p.stockQty > p.lowStockThreshold);

    const skuTrends = products.map((p) => {
      const unitsSold7d = soldQtyByProduct.get(p.id) ?? 0;
      const dailyVelocity = unitsSold7d / 7;
      const daysCover =
        dailyVelocity > 0 ? Math.round((p.stockQty / dailyVelocity) * 10) / 10 : 99;
      const status =
        p.stockQty <= Math.max(2, Math.floor(p.lowStockThreshold / 2))
          ? "CRITICAL"
          : p.stockQty <= p.lowStockThreshold
          ? "LOW"
          : "HEALTHY";

      return {
        id: p.id,
        name: p.name,
        sku: p.sku,
        category: p.category,
        unit: p.unit,
        stockQty: p.stockQty,
        lowStockThreshold: p.lowStockThreshold,
        unitsSold7d,
        dailyVelocity: Math.round(dailyVelocity * 100) / 100,
        daysCover,
        status,
        supplier: p.supplier,
        reorderSuggestedQty:
          status !== "HEALTHY"
            ? Math.max(p.lowStockThreshold * 2 - p.stockQty, 5)
            : 0,
      };
    });

    const catMap = new Map<
      string,
      { category: string; skus: number; totalUnits: number; stockCostValue: number }
    >();
    for (const p of products) {
      const cur = catMap.get(p.category) ?? {
        category: p.category,
        skus: 0,
        totalUnits: 0,
        stockCostValue: 0,
      };
      cur.skus += 1;
      cur.totalUnits += p.stockQty;
      cur.stockCostValue += p.stockQty * p.costPrice;
      catMap.set(p.category, cur);
    }

    return NextResponse.json({
      summary: {
        totalSkus: products.length,
        totalUnitsOnHand: products.reduce((s, p) => s + p.stockQty, 0),
        lowStockCount: lowStockItems.length,
        healthyCount: healthyItems.length,
        totalCostValue,
        totalRetailValue,
        potentialMarginValue: totalRetailValue - totalCostValue,
      },
      skuTrends: skuTrends.sort((a, b) => b.unitsSold7d - a.unitsSold7d),
      reorderQueue: skuTrends.filter((s) => s.status !== "HEALTHY"),
      categoryStock: Array.from(catMap.values()).sort(
        (a, b) => b.stockCostValue - a.stockCostValue
      ),
    });
  } catch (error) {
    console.error("Stock trends GET error:", error);
    return NextResponse.json(
      { error: "Failed to build stock trends" },
      { status: 500 }
    );
  }
}
