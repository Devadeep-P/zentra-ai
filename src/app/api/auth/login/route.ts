import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { attachSessionCookies, verifyPassword } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed-data";

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded(false);
    const body = await req.json();
    const phoneOrEmail = String(body.phoneOrEmail ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (!phoneOrEmail || !password) {
      return NextResponse.json(
        { error: "Phone/email and password are required" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { phoneOrEmail },
      include: {
        shops: {
          where: { isArchived: false },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid phone/email or password" },
        { status: 401 }
      );
    }

    const activeShopId =
      user.shops.find((s) => s.id === user.activeShopId)?.id ??
      user.shops[0]?.id ??
      null;

    const res = NextResponse.json({
      user: {
        id: user.id,
        fullName: user.fullName,
        phoneOrEmail: user.phoneOrEmail,
        preferredLanguage: user.preferredLanguage,
        activeShopId,
      },
      shops: user.shops,
    });

    attachSessionCookies(res, user.id, activeShopId);
    return res;
  } catch (error) {
    console.error("Login POST error:", error);
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
