import { NextRequest, NextResponse } from "next/server";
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
        creditEntries: { orderBy: { entryDate: "desc" } },
      },
      orderBy: { name: "asc" },
    });

    const enriched = customers.map((c) => {
      const creditGiven = c.creditEntries
        .filter((e) => e.type === "CREDIT_GIVEN")
        .reduce((s, e) => s + e.amount, 0);
      const paymentReceived = c.creditEntries
        .filter((e) => e.type === "PAYMENT_RECEIVED")
        .reduce((s, e) => s + e.amount, 0);
      const balance = Math.max(0, creditGiven - paymentReceived);
      const hasOverdue = c.creditEntries.some((e) => e.status === "OVERDUE");
      return {
        ...c,
        creditGiven,
        paymentReceived,
        balance,
        hasOverdue,
      };
    });

    return NextResponse.json({ customers: enriched });
  } catch (error) {
    console.error("Customers GET error:", error);
    return NextResponse.json({ error: "Failed to fetch customers" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const shopId = auth.ctx.activeShop.id;
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    if (!name) {
      return NextResponse.json({ error: "Customer name is required" }, { status: 400 });
    }

    const customer = await prisma.customer.create({
      data: {
        shopId,
        name,
        phone: body.phone ? String(body.phone).trim() : null,
        address: body.address ? String(body.address).trim() : null,
        notes: body.notes ? String(body.notes).trim() : null,
      },
    });

    return NextResponse.json({ customer }, { status: 201 });
  } catch (error) {
    console.error("Customer POST error:", error);
    return NextResponse.json({ error: "Failed to create customer" }, { status: 500 });
  }
}
