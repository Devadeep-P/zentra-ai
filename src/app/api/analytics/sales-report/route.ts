import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const shopId = auth.ctx.activeShop.id;

    const [sales, products] = await Promise.all([
      prisma.sale.findMany({ where: { shopId }, orderBy: { soldAt: "desc" } }),
      prisma.product.findMany({ where: { shopId } }),
    ]);

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const totalRevenue = sales.reduce((s, x) => s + x.totalAmount, 0);
    const totalUnits = sales.reduce((s, x) => s + x.quantity, 0);
    const totalOrders = sales.length;
    const avgOrderValue = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;

    const todaySales = sales.filter((s) => new Date(s.soldAt) >= todayStart);
    const todayRevenue = todaySales.reduce((s, x) => s + x.totalAmount, 0);

    const paymentModes = ["UPI", "CASH", "CREDIT"].map((mode) => {
      const subset = sales.filter((s) => s.paymentMode === mode);
      const amount = subset.reduce((s, x) => s + x.totalAmount, 0);
      return {
        mode,
        count: subset.length,
        amount,
        sharePct: totalRevenue > 0 ? Math.round((amount / totalRevenue) * 100) : 0,
      };
    });

    // 7-day daily sales series
    const dailySeries = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      d.setHours(0, 0, 0, 0);
      const next = new Date(d);
      next.setDate(next.getDate() + 1);
      const daySales = sales.filter((s) => {
        const t = new Date(s.soldAt);
        return t >= d && t < next;
      });
      dailySeries.push({
        date: d.toISOString().slice(0, 10),
        label: d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric" }),
        revenue: daySales.reduce((s, x) => s + x.totalAmount, 0),
        orders: daySales.length,
        units: daySales.reduce((s, x) => s + x.quantity, 0),
      });
    }

    // Top products by revenue
    const productMap = new Map(products.map((p) => [p.id, p]));
    const itemStats = new Map<
      string,
      { itemName: string; category: string; units: number; revenue: number; orders: number }
    >();
    for (const s of sales) {
      const key = s.itemName;
      const cat = s.productId ? productMap.get(s.productId)?.category ?? "General" : "General";
      const cur = itemStats.get(key) ?? {
        itemName: key,
        category: cat,
        units: 0,
        revenue: 0,
        orders: 0,
      };
      cur.units += s.quantity;
      cur.revenue += s.totalAmount;
      cur.orders += 1;
      itemStats.set(key, cur);
    }

    const topItems = Array.from(itemStats.values()).sort(
      (a, b) => b.revenue - a.revenue
    );

    return NextResponse.json({
      summary: {
        totalRevenue,
        todayRevenue,
        todayOrders: todaySales.length,
        totalOrders,
        totalUnits,
        avgOrderValue,
      },
      paymentModes,
      dailySeries,
      topItems,
      recentSales: sales.slice(0, 20),
    });
  } catch (error) {
    console.error("Sales report GET error:", error);
    return NextResponse.json(
      { error: "Failed to build sales report" },
      { status: 500 }
    );
  }
}
