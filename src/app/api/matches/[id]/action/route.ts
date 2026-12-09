import { act } from "@/lib/server/matches";
import { readBody, withUser } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return withUser(async (user) => {
    const body = await readBody(req);
    return Response.json(await act(user.id, id, body));
  });
}
