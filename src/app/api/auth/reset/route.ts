import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { hashPassword, sha256 } from "@/lib/server/auth";
import { bad, readBody, str } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const b = await readBody(req);
  const token = str(b.token, 100);
  const password = typeof b.password === "string" ? b.password : "";
  if (password.length < 8) return bad("Password must be at least 8 characters.");
  const [u] = await db
    .select()
    .from(users)
    .where(and(eq(users.resetHash, sha256(token)), gt(users.resetExpires, new Date())))
    .limit(1);
  if (!token || !u) return bad("This reset link is invalid or has expired.", 400);
  await db.update(users).set({ passwordHash: hashPassword(password), resetHash: null, resetExpires: null }).where(eq(users.id, u.id));
  await db.delete(sessions).where(eq(sessions.userId, u.id));
  return Response.json({ ok: true });
}
