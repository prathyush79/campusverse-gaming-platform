import { NextResponse, type NextRequest } from "next/server";

const COOKIE = "cv_guest";
const secret = () => process.env.GUEST_SESSION_SECRET || process.env.DATABASE_URL || "campusverse-local-guest-secret";
const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function sign(payload: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return base64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload))));
}

export async function middleware(req: NextRequest) {
  if (req.cookies.get("cv_session") || req.cookies.get(COOKIE)) return NextResponse.next();
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const id = `guest_${base64url(bytes)}`;
  const expiresAt = Date.now() + 12 * 3_600_000;
  const data = { id, displayName: `Guest ${id.slice(-4).toUpperCase()}`, avatar: "fox", expiresAt };
  const payload = base64url(new TextEncoder().encode(JSON.stringify(data)));
  const res = NextResponse.next();
  res.cookies.set(COOKIE, `${payload}.${await sign(payload)}`, { httpOnly: true, sameSite: "lax", secure: process.env.COOKIE_SECURE === "1", path: "/", expires: new Date(expiresAt) });
  return res;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
