import { getView } from "@/lib/server/matches";
import { withUser } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return withUser(async (user) => Response.json(await getView(user.id, id)));
}
