import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createSession, rateLimited, verifyPassword } from "@/lib/server/auth";
import { bad, readBody, str } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const b = await readBody(req);
  const ident = str(b.identifier, 200).toLowerCase();
  const password = typeof b.password === "string" ? b.password : "";
  if (!ident || !password) return bad("Enter your email/username and password.");
  if (rateLimited(`login:${ident}`, 10)) return bad("Too many attempts. Try again in a few minutes.", 429);
  const [u] = await db
    .select()
    .from(users)
    .where(ident.includes("@") ? eq(users.email, ident) : eq(users.username, ident))
    .limit(1);
  if (!u || !verifyPassword(password, u.passwordHash)) return bad("Incorrect credentials.", 401);
  await createSession(u.id);
  return Response.json({ ok: true });
}
