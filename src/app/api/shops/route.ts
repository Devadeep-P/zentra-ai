import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { attachSessionCookies, requireApiAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const shops = await prisma.shop.findMany({
    where: { ownerId: auth.ctx.user.id, isArchived: false },
    orderBy: { createdAt: "asc" },
  });

  const enriched = await Promise.all(
    shops.map(async (shop) => {
      const [salesAgg, expAgg, prodCount, creditEntries] = await Promise.all([
        prisma.sale.aggregate({
          where: { shopId: shop.id },
          _sum: { totalAmount: true, profitAmount: true },
          _count: true,
        }),
        prisma.expense.aggregate({
          where: { shopId: shop.id },
          _sum: { amount: true },
        }),
        prisma.product.count({ where: { shopId: shop.id } }),
        prisma.creditLedger.findMany({ where: { shopId: shop.id } }),
      ]);

      const totalSales = salesAgg._sum.totalAmount ?? 0;
      const grossProfit = salesAgg._sum.profitAmount ?? 0;
      const totalExpenses = expAgg._sum.amount ?? 0;
      const given = creditEntries
        .filter((c) => c.type === "CREDIT_GIVEN")
        .reduce((s, c) => s + c.amount, 0);
      const paid = creditEntries
        .filter((c) => c.type === "PAYMENT_RECEIVED")
        .reduce((s, c) => s + c.amount, 0);

      return {
        ...shop,
        metrics: {
          totalSales,
          netProfit: grossProfit - totalExpenses,
          salesCount: salesAgg._count,
          productCount: prodCount,
          khataDue: Math.max(0, given - paid),
        },
      };
    })
  );

  return NextResponse.json({
    shops: enriched,
    activeShopId: auth.ctx.activeShop.id,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const shopName = String(body.shopName ?? "").trim();
    const shopType = String(body.shopType ?? "General Store").trim();
    const location = String(body.location ?? "").trim();
    const switchToNew = body.switchToNew !== false;

    if (!shopName) {
      return NextResponse.json({ error: "Shop name is required" }, { status: 400 });
    }

    const shop = await prisma.shop.create({
      data: {
        ownerId: auth.ctx.user.id,
        shopName,
        shopType,
        location,
      },
    });

    if (switchToNew) {
      await prisma.user.update({
        where: { id: auth.ctx.user.id },
        data: { activeShopId: shop.id },
      });
    }

    const res = NextResponse.json({ shop }, { status: 201 });
    if (switchToNew) {
      attachSessionCookies(res, auth.ctx.user.id, shop.id);
    }
    return res;
  } catch (error) {
    console.error("Shops POST error:", error);
    return NextResponse.json({ error: "Failed to create shop" }, { status: 500 });
  }
}
