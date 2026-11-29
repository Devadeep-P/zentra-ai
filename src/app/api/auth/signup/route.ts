import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { attachSessionCookies, hashPassword } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const fullName = String(body.fullName ?? "").trim();
    const phoneOrEmail = String(body.phoneOrEmail ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const preferredLanguage = ["te", "hi", "en"].includes(body.preferredLanguage)
      ? String(body.preferredLanguage)
      : "en";
    const shopName = String(body.shopName ?? "").trim();
    const shopType = String(body.shopType ?? "Kirana & General Store").trim();
    const location = String(body.location ?? "").trim();

    if (!fullName || !phoneOrEmail || password.length < 4 || !shopName) {
      return NextResponse.json(
        {
          error:
            "Full name, phone/email, password (min 4 chars), and first shop name are required",
        },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { phoneOrEmail } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this phone or email already exists" },
        { status: 409 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          fullName,
          phoneOrEmail,
          passwordHash: hashPassword(password),
          preferredLanguage,
        },
      });

      const shop = await tx.shop.create({
        data: {
          ownerId: user.id,
          shopName,
          shopType,
          location,
        },
      });

      const updatedUser = await tx.user.update({
        where: { id: user.id },
        data: { activeShopId: shop.id },
      });

      return { user: updatedUser, shop };
    });

    const res = NextResponse.json(
      {
        user: {
          id: result.user.id,
          fullName: result.user.fullName,
          phoneOrEmail: result.user.phoneOrEmail,
          preferredLanguage: result.user.preferredLanguage,
          activeShopId: result.shop.id,
        },
        shop: result.shop,
      },
      { status: 201 }
    );

    attachSessionCookies(res, result.user.id, result.shop.id);
    return res;
  } catch (error) {
    console.error("Signup POST error:", error);
    return NextResponse.json({ error: "Signup failed" }, { status: 500 });
  }
}
