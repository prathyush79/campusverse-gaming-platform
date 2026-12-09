import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { sha256 } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  let ok = false;
  if (token) {
    const rows = await db
      .update(users)
      .set({ verification: "verified", emailVerifyHash: null })
      .where(and(eq(users.emailVerifyHash, sha256(token)), eq(users.verifyMethod, "email")))
      .returning({ id: users.id });
    ok = rows.length > 0;
  }
  return new Response(null, { status: 302, headers: { Location: ok ? "/?verified=1" : "/?verified=0" } });
}
