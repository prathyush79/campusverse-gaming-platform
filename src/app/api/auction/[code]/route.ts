import { readBody, str, withUser } from "@/lib/server/http";
import { advanceAuction, getAuctionRoom, joinAuctionRoom, pauseAuction, placeAuctionBid, resumeAuction, setAuctionTeamColor, startAuction, useAuctionRtm, sendAuctionChatMessage } from "@/lib/server/auction";
import { createSquadCricketMatch } from "@/lib/server/squad-cricket";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ code: string }> };
export async function GET(_req: Request, ctx: Context) {
  const { code } = await ctx.params;
  return withUser(async (user) => Response.json(await getAuctionRoom(user.id, code)));
}
export async function POST(req: Request, ctx: Context) {
  const { code } = await ctx.params;
  return withUser(async (user) => {
    const body = await readBody(req);
    const action = str(body.action, 20);
    if (action === "join") return Response.json(await joinAuctionRoom(user, code, str(body.teamName, 24)));
    if (action === "team-color") return Response.json(await setAuctionTeamColor(user.id, code, str(body.color, 16)));
    if (action === "start") return Response.json(await startAuction(user.id, code));
    if (action === "pause") return Response.json(await pauseAuction(user.id, code));
    if (action === "resume") return Response.json(await resumeAuction(user.id, code));
    if (action === "bid") return Response.json(await placeAuctionBid(user.id, code, Number(body.increment) || 1));
    if (action === "rtm") return Response.json(await useAuctionRtm(user.id, code));\n    if (action === "chat") return Response.json(await sendAuctionChatMessage(user.id, code, str(body.message, 500)));
    if (action === "advance") return Response.json(await advanceAuction(user.id, code));
    if (action === "unsold") return Response.json(await advanceAuction(user.id, code, true));
    if (action === "play") return Response.json(await createSquadCricketMatch(user.id, code, str(body.opponentMemberId, 64), body.overs));
    return Response.json({ error: "Unknown auction action." }, { status: 400 });
  });
}
