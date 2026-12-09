import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { challenges } from "@/db/schema";
import { createDirectMatch } from "@/lib/server/matches";
import { bad, readBody, str, withUser } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return withUser(async (user) => {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return bad("Not found.", 404);
    const action = str((await readBody(req)).action, 10);
    return db.transaction(async (tx) => {
      const [c] = await tx.select().from(challenges).where(and(eq(challenges.id, id), eq(challenges.status, "pending"))).for("update");
      if (!c) return bad("Challenge no longer available.", 404);
      if (action === "cancel" && c.fromUserId === user.id) {
        await tx.update(challenges).set({ status: "cancelled" }).where(eq(challenges.id, id));
        return Response.json({ ok: true });
      }
      if (c.toUserId !== user.id) return bad("Not your challenge.", 403);
      if (action === "decline") {
        await tx.update(challenges).set({ status: "declined" }).where(eq(challenges.id, id));
        return Response.json({ ok: true });
      }
      if (action !== "accept") return bad("Unknown action.");
      const m = await createDirectMatch(tx, c.fromUserId, c.toUserId, c.game, c.config as Record<string, unknown>, user.collegeId);
      await tx.update(challenges).set({ status: "accepted", matchId: m.id }).where(eq(challenges.id, id));
      return Response.json({ ok: true, matchId: m.id });
    });
  });
}
