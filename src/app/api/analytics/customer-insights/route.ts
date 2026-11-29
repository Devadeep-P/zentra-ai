import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const shopId = auth.ctx.activeShop.id;

    const customers = await prisma.customer.findMany({
      where: { shopId },
      include: {
        sales: { orderBy: { soldAt: "desc" } },
        creditEntries: { orderBy: { entryDate: "desc" } },
      },
    });

    const profiles = customers.map((c) => {
      const totalSpend = c.sales.reduce((s, x) => s + x.totalAmount, 0);
      const orderCount = c.sales.length;
      const creditGiven = c.creditEntries
        .filter((e) => e.type === "CREDIT_GIVEN")
        .reduce((s, e) => s + e.amount, 0);
      const paymentReceived = c.creditEntries
        .filter((e) => e.type === "PAYMENT_RECEIVED")
        .reduce((s, e) => s + e.amount, 0);
      const khataBalance = Math.max(0, creditGiven - paymentReceived);
      const hasOverdue = c.creditEntries.some((e) => e.status === "OVERDUE");

      return {
        id: c.id,
        name: c.name,
        phone: c.phone,
        address: c.address,
        orderCount,
        totalSpend,
        avgTicket: orderCount > 0 ? Math.round(totalSpend / orderCount) : 0,
        creditGiven,
        paymentReceived,
        khataBalance,
        hasOverdue,
        lastActivity:
          c.sales[0]?.soldAt ?? c.creditEntries[0]?.entryDate ?? c.createdAt,
      };
    });

    const totalCreditGiven = profiles.reduce((s, p) => s + p.creditGiven, 0);
    const totalCollected = profiles.reduce((s, p) => s + p.paymentReceived, 0);
    const totalOutstanding = profiles.reduce((s, p) => s + p.khataBalance, 0);
    const collectionRatePct =
      totalCreditGiven > 0
        ? Math.round((totalCollected / totalCreditGiven) * 1000) / 10
        : 100;

    return NextResponse.json({
      summary: {
        totalCustomers: profiles.length,
        repeatBuyers: profiles.filter((p) => p.orderCount >= 2).length,
        overdueAccounts: profiles.filter((p) => p.hasOverdue).length,
        totalOutstanding,
        collectionRatePct,
      },
      topCustomers: [...profiles].sort((a, b) => b.totalSpend - a.totalSpend),
      creditExposure: [...profiles]
        .filter((p) => p.khataBalance > 0)
        .sort((a, b) => b.khataBalance - a.khataBalance),
    });
  } catch (error) {
    console.error("Customer insights GET error:", error);
    return NextResponse.json(
      { error: "Failed to build customer insights" },
      { status: 500 }
    );
  }
}
