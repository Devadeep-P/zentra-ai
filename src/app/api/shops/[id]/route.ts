import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { attachSessionCookies, requireApiAuth } from "@/lib/auth";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await req.json();

    const shop = await prisma.shop.findFirst({
      where: { id, ownerId: auth.ctx.user.id },
    });
    if (!shop) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }

    if (body.isArchived === true) {
      const activeCount = await prisma.shop.count({
        where: { ownerId: auth.ctx.user.id, isArchived: false },
      });
      if (activeCount <= 1) {
        return NextResponse.json(
          { error: "Cannot archive your only active shop" },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.shop.update({
      where: { id },
      data: {
        ...(body.shopName !== undefined
          ? { shopName: String(body.shopName).trim() }
          : {}),
        ...(body.shopType !== undefined
          ? { shopType: String(body.shopType).trim() }
          : {}),
        ...(body.location !== undefined
          ? { location: String(body.location).trim() }
          : {}),
        ...(body.isArchived !== undefined
          ? { isArchived: Boolean(body.isArchived) }
          : {}),
      },
    });

    const res = NextResponse.json({ shop: updated });
    if (updated.isArchived && auth.ctx.activeShop.id === id) {
      const fallback = await prisma.shop.findFirst({
        where: { ownerId: auth.ctx.user.id, isArchived: false },
        orderBy: { createdAt: "asc" },
      });
      if (fallback) {
        await prisma.user.update({
          where: { id: auth.ctx.user.id },
          data: { activeShopId: fallback.id },
        });
        attachSessionCookies(res, auth.ctx.user.id, fallback.id);
      }
    }
    return res;
  } catch (error) {
    console.error("Shop PATCH error:", error);
    return NextResponse.json({ error: "Failed to update shop" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const shop = await prisma.shop.findFirst({
      where: { id, ownerId: auth.ctx.user.id },
    });
    if (!shop) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }

    const activeCount = await prisma.shop.count({
      where: { ownerId: auth.ctx.user.id, isArchived: false },
    });
    if (activeCount <= 1 && !shop.isArchived) {
      return NextResponse.json(
        { error: "Cannot delete your only active shop" },
        { status: 400 }
      );
    }

    await prisma.shop.delete({ where: { id } });

    const res = NextResponse.json({ deleted: true });
    if (auth.ctx.activeShop.id === id) {
      const fallback = await prisma.shop.findFirst({
        where: { ownerId: auth.ctx.user.id, isArchived: false },
        orderBy: { createdAt: "asc" },
      });
      if (fallback) {
        await prisma.user.update({
          where: { id: auth.ctx.user.id },
          data: { activeShopId: fallback.id },
        });
        attachSessionCookies(res, auth.ctx.user.id, fallback.id);
      }
    }
    return res;
  } catch (error) {
    console.error("Shop DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete shop" }, { status: 500 });
  }
}
