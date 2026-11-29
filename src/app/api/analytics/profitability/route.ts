import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const shopId = auth.ctx.activeShop.id;

    const [sales, expenses, products] = await Promise.all([
      prisma.sale.findMany({ where: { shopId }, orderBy: { soldAt: "desc" } }),
      prisma.expense.findMany({ where: { shopId }, orderBy: { expenseDate: "desc" } }),
      prisma.product.findMany({ where: { shopId } }),
    ]);

    const revenue = sales.reduce((s, x) => s + x.totalAmount, 0);
    const cogs = sales.reduce((s, x) => s + x.costAmount, 0);
    const grossProfit = sales.reduce((s, x) => s + x.profitAmount, 0);
    const operatingExpenses = expenses.reduce((s, x) => s + x.amount, 0);
    const netProfit = grossProfit - operatingExpenses;

    const grossMarginPct = revenue > 0 ? Math.round((grossProfit / revenue) * 1000) / 10 : 0;
    const netMarginPct = revenue > 0 ? Math.round((netProfit / revenue) * 1000) / 10 : 0;

    // Expense breakdown by category
    const expCatMap = new Map<string, number>();
    for (const e of expenses) {
      expCatMap.set(e.category, (expCatMap.get(e.category) ?? 0) + e.amount);
    }
    const expensesByCategory = Array.from(expCatMap.entries())
      .map(([category, amount]) => ({
        category,
        amount,
        sharePct:
          operatingExpenses > 0 ? Math.round((amount / operatingExpenses) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    // 7-day profit vs expense trend
    const dailyProfitability = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      d.setHours(0, 0, 0, 0);
      const next = new Date(d);
      next.setDate(next.getDate() + 1);

      const dSales = sales.filter((s) => {
        const t = new Date(s.soldAt);
        return t >= d && t < next;
      });
      const dExps = expenses.filter((e) => {
        const t = new Date(e.expenseDate);
        return t >= d && t < next;
      });
      const gp = dSales.reduce((s, x) => s + x.profitAmount, 0);
      const exp = dExps.reduce((s, x) => s + x.amount, 0);
      dailyProfitability.push({
        label: d.toLocaleDateString("en-IN", { weekday: "short" }),
        revenue: dSales.reduce((s, x) => s + x.totalAmount, 0),
        grossProfit: gp,
        expenses: exp,
        netProfit: gp - exp,
      });
    }

    // Per-product profitability ranking
    const prodStats = new Map<
      string,
      { name: string; revenue: number; cost: number; profit: number; units: number }
    >();
    for (const s of sales) {
      const cur = prodStats.get(s.itemName) ?? {
        name: s.itemName,
        revenue: 0,
        cost: 0,
        profit: 0,
        units: 0,
      };
      cur.revenue += s.totalAmount;
      cur.cost += s.costAmount;
      cur.profit += s.profitAmount;
      cur.units += s.quantity;
      prodStats.set(s.itemName, cur);
    }

    const productMargins = Array.from(prodStats.values())
      .map((p) => ({
        ...p,
        marginPct: p.revenue > 0 ? Math.round((p.profit / p.revenue) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.profit - a.profit);

    const highestCatalogMargin = [...products]
      .map((p) => ({
        id: p.id,
        name: p.name,
        unitMargin: p.sellingPrice - p.costPrice,
        marginPct:
          p.sellingPrice > 0
            ? Math.round(((p.sellingPrice - p.costPrice) / p.sellingPrice) * 1000) / 10
            : 0,
      }))
      .sort((a, b) => b.marginPct - a.marginPct);

    return NextResponse.json({
      summary: {
        revenue,
        cogs,
        grossProfit,
        operatingExpenses,
        netProfit,
        grossMarginPct,
        netMarginPct,
      },
      expensesByCategory,
      dailyProfitability,
      productMargins,
      highestCatalogMargin: highestCatalogMargin.slice(0, 5),
    });
  } catch (error) {
    console.error("Profitability GET error:", error);
    return NextResponse.json(
      { error: "Failed to build profitability report" },
      { status: 500 }
    );
  }
}
