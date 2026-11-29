import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/seed-data";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const force = Boolean(body?.force);
    const result = await ensureSeeded(force);
    return NextResponse.json(result);
  } catch (error) {
    console.error("Seed POST error:", error);
    return NextResponse.json({ error: "Failed to seed database" }, { status: 500 });
  }
}
