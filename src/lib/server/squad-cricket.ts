import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { auctionMembers, auctionRooms, matches } from "@/db/schema";
import { AUCTION_PLAYERS } from "@/lib/auction/players";
import { CRICKET_OVERS } from "@/lib/constants";
import { HttpError } from "@/lib/server/http";
import { initSquadCricket, type SquadPlayer } from "@/lib/cricket/squad-engine";

type SquadPick = { playerId: string; price: number };

export async function createSquadCricketMatch(userId: string, codeRaw: string, opponentMemberId: string, oversRaw: unknown) {
  const code = codeRaw.trim().toUpperCase();
  const overs = Number(oversRaw);
  if (!(CRICKET_OVERS as readonly number[]).includes(overs)) throw new HttpError("Choose a valid number of overs.");
  return db.transaction(async (tx) => {
    const [room] = await tx.select().from(auctionRooms).where(eq(auctionRooms.code, code)).for("update");
    if (!room || room.status !== "completed") throw new HttpError("Finish the auction before starting a full-squad match.", 409);
    const members = await tx.select().from(auctionMembers).where(eq(auctionMembers.roomId, room.id));
    const mine = members.find((m) => m.userId === userId);
    const opponent = members.find((m) => m.id === opponentMemberId);
    if (!mine || !opponent) throw new HttpError("Both teams must belong to this private auction.", 403);
    if (mine.id === opponent.id) throw new HttpError("Choose another manager's team.");
    const myPicks = mine.squad as SquadPick[];
    const opponentPicks = opponent.squad as SquadPick[];
    if (myPicks.length !== 11 || opponentPicks.length !== 11) throw new HttpError("Both teams need a complete 11-player squad.");
    const toPlayers = (picks: SquadPick[]): SquadPlayer[] => picks.map(({ playerId }) => {
      const p = AUCTION_PLAYERS.find((candidate) => candidate.id === playerId);
      if (!p) throw new HttpError("A selected player is no longer available.");
      return { id: p.id, name: p.name, role: p.role };
    });
    const teams = {
      p1: { name: mine.teamName, players: toPlayers(myPicks) },
      p2: { name: opponent.teamName, players: toPlayers(opponentPicks) },
    };
    const firstBatter = Math.random() < 0.5 ? "p1" as const : "p2" as const;
    const [match] = await tx.insert(matches).values({
      game: "cricket",
      mode: "squad",
      status: "active",
      player1Id: userId,
      player2Id: opponent.userId,
      config: { format: "squad", overs, auctionCode: code, teamNames: { p1: mine.teamName, p2: opponent.teamName } },
      state: initSquadCricket(overs, teams, firstBatter),
      startedAt: new Date(),
    }).returning();
    return { matchId: match.id };
  });
}
