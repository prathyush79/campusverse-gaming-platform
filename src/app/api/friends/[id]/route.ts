import { and, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { friendships } from "@/db/schema";
import { bad, readBody, str, withUser } from "@/lib/server/http";

export const dynamic = "force-dynamic";

const uuid = /^[0-9a-f-]{36}$/i;

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return withUser(async (user) => {
    if (!uuid.test(id)) return bad("Not found.", 404);
    const b = await readBody(req);
    const action = str(b.action, 10);
    const [f] = await db.select().from(friendships).where(and(eq(friendships.id, id), eq(friendships.addresseeId, user.id), eq(friendships.status, "pending")));
    if (!f) return bad("Request not found.", 404);
    if (action === "accept") await db.update(friendships).set({ status: "accepted" }).where(eq(friendships.id, id));
    else await db.delete(friendships).where(eq(friendships.id, id));
    return Response.json({ ok: true });
  });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return withUser(async (user) => {
    if (!uuid.test(id)) return bad("Not found.", 404);
    await db.delete(friendships).where(and(eq(friendships.id, id), or(eq(friendships.requesterId, user.id), eq(friendships.addresseeId, user.id))));
    return Response.json({ ok: true });
  });
}
