import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const shopId = auth.ctx.activeShop.id;
    const customerId = req.nextUrl.searchParams.get("customerId");

    const entries = await prisma.creditLedger.findMany({
      include: { customer: true },
      where: {
        shopId,
        ...(customerId ? { customerId } : {}),
      },
      orderBy: { entryDate: "desc" },
    });

    return NextResponse.json({ entries });
  } catch (error) {
    console.error("Credits GET error:", error);
    return NextResponse.json({ error: "Failed to fetch credit ledger" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const shopId = auth.ctx.activeShop.id;
    const body = await req.json();
    const amount = Number(body.amount ?? 0);
    if (amount <= 0) {
      return NextResponse.json({ error: "Amount must be positive" }, { status: 400 });
    }

    let customerId = body.customerId ? String(body.customerId) : "";
    const customerName = String(body.customerName ?? "").trim();

    if (!customerId && customerName) {
      const found = await prisma.customer.findFirst({
        where: { shopId, name: { contains: customerName } },
      });
      if (found) {
        customerId = found.id;
      } else {
        const created = await prisma.customer.create({
          data: {
            shopId,
            name: customerName,
            phone: body.customerPhone ? String(body.customerPhone).trim() : null,
          },
        });
        customerId = created.id;
      }
    }

    if (!customerId) {
      return NextResponse.json(
        { error: "Customer selection or name is required" },
        { status: 400 }
      );
    }

    const type =
      body.type === "PAYMENT_RECEIVED" ? "PAYMENT_RECEIVED" : "CREDIT_GIVEN";
    const dueDate = body.dueDate
      ? new Date(body.dueDate)
      : type === "CREDIT_GIVEN"
      ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      : null;

    const entry = await prisma.creditLedger.create({
      data: {
        shopId,
        customerId,
        type,
        amount,
        description:
          String(body.description ?? "").trim() ||
          (type === "PAYMENT_RECEIVED" ? "Khata payment received" : "Udhar credit entry"),
        paymentMode: body.paymentMode
          ? String(body.paymentMode)
          : type === "PAYMENT_RECEIVED"
          ? "UPI"
          : "UDHAR",
        dueDate,
        status: type === "PAYMENT_RECEIVED" ? "SETTLED" : "OPEN",
      },
      include: { customer: true },
    });

    return NextResponse.json({ entry }, { status: 201 });
  } catch (error) {
    console.error("Credits POST error:", error);
    return NextResponse.json({ error: "Failed to record credit entry" }, { status: 500 });
  }
}
