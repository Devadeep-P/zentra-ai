import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { getDateRange } from "@/lib/report-utils";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const timeframe = searchParams.get("timeframe") || "daily";
    const customStart = searchParams.get("startDate");
    const customEnd = searchParams.get("endDate");
    const shopId = auth.ctx.activeShop.id;

    const { start, end } = getDateRange(timeframe, customStart, customEnd);

    const [salesCount, salesAgg, expensesCount, expensesAgg, productsCount, stockValuationAgg, khataCustomersCount, khataDuesAgg] = await Promise.all([
      prisma.sale.count({
        where: { shopId, soldAt: { gte: start, lte: end } },
      }),
      prisma.sale.aggregate({
        where: { shopId, soldAt: { gte: start, lte: end } },
        _sum: { totalAmount: true },
      }),
      prisma.expense.count({
        where: { shopId, expenseDate: { gte: start, lte: end } },
      }),
      prisma.expense.aggregate({
        where: { shopId, expenseDate: { gte: start, lte: end } },
        _sum: { amount: true },
      }),
      prisma.product.count({
        where: { shopId },
      }),
      prisma.product.findMany({
        where: { shopId },
        select: { stockQty: true, sellingPrice: true, costPrice: true },
      }),
      prisma.customer.count({
        where: { shopId },
      }),
      prisma.creditLedger.aggregate({
        where: { shopId, status: "OPEN" },
        _sum: { amount: true },
      }),
    ]);

    const totalSalesAmount = salesAgg._sum?.totalAmount || 0;
    const totalExpensesAmount = expensesAgg._sum?.amount || 0;
    const totalStockValue = stockValuationAgg.reduce((acc, p) => acc + (p.stockQty * p.sellingPrice), 0);
    const totalPendingDues = khataDuesAgg._sum?.amount || 0;

    return NextResponse.json({
      success: true,
      period: {
        timeframe,
        start: start.toISOString(),
        end: end.toISOString(),
        formattedLabel: `${start.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} - ${end.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`,
      },
      counts: {
        sales: salesCount,
        expenses: expensesCount,
        products: productsCount,
        khataCustomers: khataCustomersCount,
      },
      summary: {
        totalSales: totalSalesAmount,
        totalExpenses: totalExpensesAmount,
        netProfit: totalSalesAmount - totalExpensesAmount,
        stockValuation: totalStockValue,
        pendingKhataDues: totalPendingDues,
      },
    });
  } catch (err: unknown) {
    console.error("Preview report error:", err);
    return NextResponse.json(
      { error: "Failed to generate report preview", details: String(err) },
      { status: 500 }
    );
  }
}
