import { NextResponse } from "next/server";
import { clearSessionCookies } from "@/lib/auth";

export async function POST() {
  const res = NextResponse.json({ loggedOut: true });
  clearSessionCookies(res);
  return res;
}
