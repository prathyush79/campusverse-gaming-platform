import { eq } from "drizzle-orm";
import { db } from "@/db";
import { colleges, users } from "@/db/schema";
import { deliverLink, randomToken, sha256 } from "@/lib/server/auth";
import { bad, readBody, str, withUser } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** Unverified students can resend the institution-email link or ask an administrator to approve them. */
export async function POST(req: Request) {
  return withUser(async (user) => {
    if (user.verification === "verified") return Response.json({ ok: true });
    const b = await readBody(req);
    const action = str(b.action, 30);
    if (action === "request_admin") {
      await db.update(users).set({ verification: "pending", verifyMethod: "admin" }).where(eq(users.id, user.id));
      return Response.json({ ok: true });
    }
    if (action === "resend") {
      const [c] = user.collegeId ? await db.select().from(colleges).where(eq(colleges.id, user.collegeId)) : [];
      const domain = user.email.split("@")[1];
      if (!c || !c.emailDomains.some((d) => domain === d || domain.endsWith(`.${d}`)))
        return bad("Your email is not an institution address for this college.");
      const token = randomToken(24);
      await db.update(users).set({ emailVerifyHash: sha256(token), verifyMethod: "email", verification: "unverified" }).where(eq(users.id, user.id));
      return Response.json({ ok: true, verifyLink: deliverLink("verify", user.email, `/api/auth/verify-email?token=${token}`) });
    }
    return bad("Unknown action.");
  });
}
