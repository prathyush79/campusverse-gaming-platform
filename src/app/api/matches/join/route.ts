import { joinRoom } from "@/lib/server/matches";
import { bad, readBody, str, withUser } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return withUser(async (user) => {
    const b = await readBody(req);
    const code = str(b.code, 12);
    if (!code) return bad("Enter a room code.");
    const m = await joinRoom(user, code);
    return Response.json({ id: m.id });
  });
}
