import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { attachSessionCookies, requireApiAuth } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const shopId = String(body.shopId ?? "").trim();
    if (!shopId) {
      return NextResponse.json({ error: "shopId is required" }, { status: 400 });
    }

    const shop = await prisma.shop.findFirst({
      where: { id: shopId, ownerId: auth.ctx.user.id, isArchived: false },
    });
    if (!shop) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }

    await prisma.user.update({
      where: { id: auth.ctx.user.id },
      data: { activeShopId: shop.id },
    });

    const res = NextResponse.json({ activeShop: shop });
    attachSessionCookies(res, auth.ctx.user.id, shop.id);
    return res;
  } catch (error) {
    console.error("Switch shop error:", error);
    return NextResponse.json({ error: "Failed to switch shop" }, { status: 500 });
  }
}
