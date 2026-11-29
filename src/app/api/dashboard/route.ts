import { NextResponse } from "next/server";
import { getDashboardSummary } from "@/lib/dashboard-service";
import { requireApiAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const summary = await getDashboardSummary(auth.ctx.activeShop.id);
    return NextResponse.json(summary);
  } catch (error) {
    console.error("Dashboard GET error:", error);
    return NextResponse.json(
      { error: "Failed to load dashboard metrics" },
      { status: 500 }
    );
  }
}
