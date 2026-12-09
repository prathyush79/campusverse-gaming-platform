import { recordSoloChess } from "@/lib/server/matches";
import { bad, readBody, str, withUser } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return withUser(async (user) => {
    const b = await readBody(req);
    const result = str(b.result, 10);
    const color = str(b.color, 1);
    if (!["win", "loss", "draw"].includes(result) || !["w", "b"].includes(color) || !Array.isArray(b.moves))
      return bad("Invalid payload.");
    const m = await recordSoloChess(user, {
      level: str(b.level, 20),
      color: color as "w" | "b",
      result: result as "win" | "loss" | "draw",
      moves: b.moves.map((x) => String(x)),
      resigned: b.resigned === true,
    });
    return Response.json({ id: m.id, xp: m.p1Xp });
  });
}
