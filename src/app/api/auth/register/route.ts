import { count, eq, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { AVATAR_IDS } from "@/lib/constants";
import { createSession, hashPassword, rateLimited } from "@/lib/server/auth";
import { bad, readBody, str } from "@/lib/server/http";
import { ensureSeed } from "@/lib/server/seed";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  if (rateLimited(`reg:${ip}`, 20)) return bad("Too many attempts. Try again later.", 429);
  await ensureSeed();
  const b = await readBody(req);
  const email = str(b.email, 200).toLowerCase();
  const password = typeof b.password === "string" ? b.password : "";
  const username = str(b.username, 20).toLowerCase();
  const displayName = str(b.displayName, 30);
  const avatar = AVATAR_IDS.includes(str(b.avatar, 20)) ? str(b.avatar, 20) : "fox";

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad("Enter a valid email address.");
  if (password.length < 8) return bad("Password must be at least 8 characters.");
  if (!/^[a-z0-9_]{3,20}$/.test(username)) return bad("Username: 3-20 letters, numbers or underscores.");
  if (displayName.length < 2) return bad("Display name is required.");

  const [dupe] = await db
    .select({ id: users.id })
    .from(users)
    .where(or(eq(users.email, email), eq(users.username, username)))
    .limit(1);
  if (dupe) return bad("That email or username is already registered.", 409);

  const user = await db.transaction(async (tx) => {
    // Serialize the first-user check so concurrent registrations cannot both become admins.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('campusverse:first-user'))`);
    const [{ n }] = await tx.select({ n: count() }).from(users);
    const [created] = await tx
      .insert(users)
      .values({
        email,
        passwordHash: hashPassword(password),
        username,
        displayName,
        avatar,
        collegeId: null,
        departmentId: null,
        role: n === 0 ? "admin" : "student",
        verification: "unverified",
        verifyMethod: null,
        emailVerifyHash: null,
      })
      .returning();
    return created;
  });

  await createSession(user.id);
  return Response.json({ ok: true, verification: user.verification });
}
