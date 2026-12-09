import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { deliverLink, randomToken, rateLimited, sha256 } from "@/lib/server/auth";
import { bad, readBody, str } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const b = await readBody(req);
  const email = str(b.email, 200).toLowerCase();
  if (!email) return bad("Enter your email.");
  if (rateLimited(`forgot:${email}`, 5)) return bad("Too many requests. Try again later.", 429);
  const [u] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  let resetLink: string | undefined;
  if (u) {
    const token = randomToken(24);
    await db
      .update(users)
      .set({ resetHash: sha256(token), resetExpires: new Date(Date.now() + 3600_000) })
      .where(eq(users.id, u.id));
    resetLink = deliverLink("reset", email, `/reset?token=${token}`);
  }
  // Same response whether or not the account exists.
  return Response.json({ ok: true, resetLink });
}
