import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const shopId = auth.ctx.activeShop.id;
    const category = req.nextUrl.searchParams.get("category");
    const expenses = await prisma.expense.findMany({
      where: {
        shopId,
        ...(category && category !== "ALL" ? { category } : {}),
      },
      orderBy: { expenseDate: "desc" },
    });

    return NextResponse.json({ expenses });
  } catch (error) {
    console.error("Expenses GET error:", error);
    return NextResponse.json({ error: "Failed to fetch expenses" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const shopId = auth.ctx.activeShop.id;
    const body = await req.json();
    const title = String(body.title ?? "").trim();
    const amount = Number(body.amount ?? 0);

    if (!title || amount <= 0) {
      return NextResponse.json(
        { error: "Title and positive amount are required" },
        { status: 400 }
      );
    }

    const expense = await prisma.expense.create({
      data: {
        shopId,
        title,
        category: String(body.category ?? "OTHER").trim() || "OTHER",
        amount,
        paymentMode: String(body.paymentMode ?? "CASH").trim() || "CASH",
        vendor: body.vendor ? String(body.vendor).trim() : null,
        notes: body.notes ? String(body.notes).trim() : null,
        expenseDate: body.expenseDate ? new Date(body.expenseDate) : new Date(),
      },
    });

    return NextResponse.json({ expense }, { status: 201 });
  } catch (error) {
    console.error("Expenses POST error:", error);
    return NextResponse.json({ error: "Failed to create expense" }, { status: 500 });
  }
}
