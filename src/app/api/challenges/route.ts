import { and, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { challenges, friendships } from "@/db/schema";
import { cleanConfig } from "@/lib/server/matches";
import { bad, readBody, str, withUser } from "@/lib/server/http";
import { isVerified } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

/** Challenge an accepted friend to a game. */
export async function POST(req: Request) {
  return withUser(async (user) => {
    if (!isVerified(user)) return bad("Verify your college membership first.", 403);
    const b = await readBody(req);
    const toUserId = str(b.toUserId, 60);
    const game = str(b.game, 20);
    if (game !== "chess" && game !== "cricket") return bad("Unknown game.");
    if (!/^[0-9a-f-]{36}$/i.test(toUserId)) return bad("Unknown player.");
    const [f] = await db
      .select()
      .from(friendships)
      .where(
        and(
          eq(friendships.status, "accepted"),
          or(
            and(eq(friendships.requesterId, user.id), eq(friendships.addresseeId, toUserId)),
            and(eq(friendships.requesterId, toUserId), eq(friendships.addresseeId, user.id)),
          ),
        ),
      );
    if (!f) return bad("You can only challenge friends.", 403);
    const [dupe] = await db
      .select()
      .from(challenges)
      .where(and(eq(challenges.fromUserId, user.id), eq(challenges.toUserId, toUserId), eq(challenges.status, "pending"), eq(challenges.game, game)));
    if (dupe) return bad("You already have a pending challenge for this friend.", 409);
    await db.insert(challenges).values({ fromUserId: user.id, toUserId, game, config: cleanConfig(game, b.config) });
    return Response.json({ ok: true });
  });
}
