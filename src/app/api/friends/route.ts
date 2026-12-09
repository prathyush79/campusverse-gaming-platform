import { and, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { friendships, users } from "@/db/schema";
import { isVerified } from "@/lib/server/auth";
import { bad, readBody, str, withUser } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** Send a friend request by username (same verified college only). */
export async function POST(req: Request) {
  return withUser(async (user) => {
    if (!isVerified(user)) return bad("Verify your college membership to add friends.", 403);
    const b = await readBody(req);
    const username = str(b.username, 20).toLowerCase().replace(/^@/, "");
    const [target] = await db.select().from(users).where(eq(users.username, username)).limit(1);
    if (!target || target.collegeId !== user.collegeId || target.verification !== "verified") return bad("No verified student with that username at your college.", 404);
    if (target.id === user.id) return bad("That's you!");
    const [existing] = await db
      .select()
      .from(friendships)
      .where(
        or(
          and(eq(friendships.requesterId, user.id), eq(friendships.addresseeId, target.id)),
          and(eq(friendships.requesterId, target.id), eq(friendships.addresseeId, user.id)),
        ),
      );
    if (existing) {
      if (existing.status === "pending" && existing.addresseeId === user.id) {
        await db.update(friendships).set({ status: "accepted" }).where(eq(friendships.id, existing.id));
        return Response.json({ ok: true, accepted: true });
      }
      return bad(existing.status === "accepted" ? "You are already friends." : "Request already sent.", 409);
    }
    await db.insert(friendships).values({ requesterId: user.id, addresseeId: target.id });
    return Response.json({ ok: true });
  });
}
