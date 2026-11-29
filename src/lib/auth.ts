import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "./prisma";

const SESSION_COOKIE = "zentra_session";
const ACTIVE_SHOP_COOKIE = "zentra_active_shop";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

function getSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.GEMINI_API_KEY ||
    "zentra-ai-terracotta-ink-local-secret-2026"
  );
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function signToken(payload: { userId: string; exp: number }): string {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

function verifyToken(token: string): { userId: string; exp: number } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSecret())
    .update(data)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (!parsed.userId || typeof parsed.exp !== "number") return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function attachSessionCookies(
  res: NextResponse,
  userId: string,
  activeShopId?: string | null
) {
  const exp = Date.now() + SESSION_TTL_SECONDS * 1000;
  const token = signToken({ userId, exp });

  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });

  if (activeShopId) {
    res.cookies.set(ACTIVE_SHOP_COOKIE, activeShopId, {
      httpOnly: false,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_TTL_SECONDS,
    });
  }
}

export function clearSessionCookies(res: NextResponse) {
  res.cookies.delete(SESSION_COOKIE);
  res.cookies.delete(ACTIVE_SHOP_COOKIE);
}

export interface AuthUserDTO {
  id: string;
  fullName: string;
  phoneOrEmail: string;
  preferredLanguage: string;
  activeShopId: string | null;
}

export interface ShopDTO {
  id: string;
  ownerId: string;
  shopName: string;
  shopType: string;
  location: string;
  isArchived: boolean;
  createdAt: string;
}

export interface AuthContext {
  user: AuthUserDTO;
  shops: ShopDTO[];
  activeShop: ShopDTO;
}

export async function getAuthContext(): Promise<AuthContext | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const verified = verifyToken(token);
  if (!verified) return null;

  const user = await prisma.user.findUnique({
    where: { id: verified.userId },
    include: {
      shops: {
        where: { isArchived: false },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!user || user.shops.length === 0) return null;

  const cookieShopId = cookieStore.get(ACTIVE_SHOP_COOKIE)?.value;
  const candidateShopId = cookieShopId || user.activeShopId;
  const activeShop =
    user.shops.find((s) => s.id === candidateShopId) ?? user.shops[0];

  const shops: ShopDTO[] = user.shops.map((s) => ({
    id: s.id,
    ownerId: s.ownerId,
    shopName: s.shopName,
    shopType: s.shopType,
    location: s.location,
    isArchived: s.isArchived,
    createdAt: s.createdAt.toISOString(),
  }));

  return {
    user: {
      id: user.id,
      fullName: user.fullName,
      phoneOrEmail: user.phoneOrEmail,
      preferredLanguage: user.preferredLanguage,
      activeShopId: activeShop.id,
    },
    shops,
    activeShop: shops.find((s) => s.id === activeShop.id) ?? shops[0],
  };
}

export async function requireApiAuth(): Promise<
  | { ok: true; ctx: AuthContext }
  | { ok: false; response: NextResponse }
> {
  const ctx = await getAuthContext();
  if (!ctx) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Unauthorized. Please log in." },
        { status: 401 }
      ),
    };
  }
  return { ok: true, ctx };
}
