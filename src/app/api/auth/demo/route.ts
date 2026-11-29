import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { attachSessionCookies } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed-data";

export async function POST() {
  try {
    await ensureSeeded(false);
    const demoUser = await prisma.user.findUnique({
      where: { phoneOrEmail: "ramesh@zentra.ai" },
      include: {
        shops: {
          where: { isArchived: false },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!demoUser || demoUser.shops.length === 0) {
      return NextResponse.json({ error: "Demo account not available" }, { status: 404 });
    }

    const activeShopId = demoUser.activeShopId ?? demoUser.shops[0].id;
    const res = NextResponse.json({
      user: {
        id: demoUser.id,
        fullName: demoUser.fullName,
        phoneOrEmail: demoUser.phoneOrEmail,
        preferredLanguage: demoUser.preferredLanguage,
        activeShopId,
      },
      shops: demoUser.shops,
    });

    attachSessionCookies(res, demoUser.id, activeShopId);
    return res;
  } catch (error) {
    console.error("Demo auth error:", error);
    return NextResponse.json({ error: "Demo login failed" }, { status: 500 });
  }
}
