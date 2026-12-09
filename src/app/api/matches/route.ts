import { createMatch } from "@/lib/server/matches";
import { readBody, str, withUser } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return withUser(async (user) => {
    const b = await readBody(req);
    const m = await createMatch(user, { game: str(b.game, 20), mode: str(b.mode, 20), config: b.config, level: str(b.level, 20) });
    return Response.json({ id: m.id, roomCode: m.roomCode });
  });
}
