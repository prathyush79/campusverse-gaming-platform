import { cancelQuick, quickMatch } from "@/lib/server/matches";
import { readBody, str, withUser } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return withUser(async (user) => {
    const b = await readBody(req);
    return Response.json(await quickMatch(user, str(b.game, 20), b.config));
  });
}

export async function DELETE() {
  return withUser(async (user) => {
    await cancelQuick(user.id);
    return Response.json({ ok: true });
  });
}
