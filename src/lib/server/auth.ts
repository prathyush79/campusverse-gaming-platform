import crypto from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users, type User } from "@/db/schema";

const COOKIE = "cv_session";
const GUEST_COOKIE = "cv_guest";
const SESSION_DAYS = 30;
const GUEST_HOURS = 12;
const guestSecret = () => process.env.GUEST_SESSION_SECRET || process.env.DATABASE_URL || "campusverse-local-guest-secret";

export const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex");
export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString("hex");

export function hashPassword(password: string) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  try {
    const test = crypto.scryptSync(password, salt, 64);
    const known = Buffer.from(hash, "hex");
    return known.length === test.length && crypto.timingSafeEqual(known, test);
  } catch {
    return false;
  }
}

export async function createSession(userId: string) {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.insert(sessions).values({ tokenHash: sha256(token), userId, expiresAt });
  const jar = await cookies();
  jar.set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.COOKIE_SECURE === "1", path: "/", expires: expiresAt });
  jar.delete(GUEST_COOKIE);
}

function signGuest(payload: string) {
  return crypto.createHmac("sha256", guestSecret()).update(payload).digest("hex");
}

export type Guest = { id: string; displayName: string; avatar: string; expiresAt: number };

export async function createGuestSession(nickname?: string) {
  const id = `guest_${randomToken(12)}`;
  const clean = (nickname || "").replace(/[^a-zA-Z0-9 _-]/g, "").trim().slice(0, 24);
  const displayName = clean || `Guest ${id.slice(-4).toUpperCase()}`;
  const expiresAt = Date.now() + GUEST_HOURS * 3_600_000;
  const payload = Buffer.from(JSON.stringify({ id, displayName, avatar: "fox", expiresAt })).toString("base64url");
  const jar = await cookies();
  jar.set(GUEST_COOKIE, `${payload}.${signGuest(payload)}`, { httpOnly: true, sameSite: "lax", secure: process.env.COOKIE_SECURE === "1", path: "/", expires: new Date(expiresAt) });
  return { id, displayName, avatar: "fox", expiresAt } satisfies Guest;
}

export const getCurrentGuest = cache(async (): Promise<Guest | null> => {
  const value = (await cookies()).get(GUEST_COOKIE)?.value;
  if (!value) return null;
  const [payload, signature] = value.split(".");
  const expected = signGuest(payload || "");
  if (!payload || !signature || signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  try {
    const guest = JSON.parse(Buffer.from(payload, "base64url").toString()) as Guest;
    return guest.expiresAt > Date.now() ? guest : null;
  } catch {
    return null;
  }
});

export async function ensureGuestSession() {
  return (await getCurrentGuest()) ?? createGuestSession();
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
  jar.delete(COOKIE);
  jar.delete(GUEST_COOKIE);
}

export const getCurrentUser = cache(async (): Promise<User | null> => {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const rows = await db.select({ user: users }).from(sessions).innerJoin(users, eq(users.id, sessions.userId)).where(and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, new Date()))).limit(1);
  return rows[0]?.user ?? null;
});

export async function requireUser(): Promise<User> {
  const u = await getCurrentUser();
  if (!u) redirect("/login");
  return u;
}

export const isVerified = (u: User) => u.role === "admin" || (u.verification === "verified" && !!u.collegeId);
export const isAdmin = (u: User) => u.role === "admin" || u.role === "college_admin";

const hits = new Map<string, number[]>();
export function rateLimited(key: string, max = 10, windowMs = 15 * 60_000) {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(key, arr);
  return arr.length > max;
}

export function deliverLink(kind: string, email: string, link: string) {
  console.log(`[mail:${kind}] to=${email} link=${link}`);
  return process.env.MAIL_MODE === "smtp" ? undefined : link;
}
