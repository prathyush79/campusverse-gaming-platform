import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { matches, userAchievements, users, type Match } from "@/db/schema";
import { levelFromXp } from "@/lib/constants";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type Result = "p1" | "p2" | "draw";
type Outcome = "win" | "loss" | "draw";

const COMPUTER_XP: Record<string, number> = { beginner: 10, easy: 20, medium: 35, hard: 50 };

export function xpFor(m: Pick<Match, "mode" | "computerLevel">, outcome: Outcome) {
  if (m.mode === "practice") return 0;
  if (m.mode === "computer") {
    const base = COMPUTER_XP[m.computerLevel ?? "easy"] ?? 10;
    return outcome === "win" ? base : outcome === "draw" ? Math.round(base / 2) : 5;
  }
  return outcome === "win" ? 60 : outcome === "draw" ? 35 : 20;
}

const K = 32;

/**
 * Finishes a match exactly once: stores the result, applies Elo changes (ranked
 * human-vs-human only), awards XP and checks achievements. Must be called inside
 * a transaction that already holds the match row lock.
 */
export async function settleMatch(tx: Tx, m: Match, result: Result, reason: string, state?: unknown): Promise<Match> {
  if (m.status === "finished") return m;
  const [p1] = await tx.select().from(users).where(eq(users.id, m.player1Id));
  const p2 = m.player2Id ? (await tx.select().from(users).where(eq(users.id, m.player2Id)))[0] : null;

  const o1: Outcome = result === "draw" ? "draw" : result === "p1" ? "win" : "loss";
  const o2: Outcome = result === "draw" ? "draw" : result === "p2" ? "win" : "loss";

  let c1: number | null = null;
  let c2: number | null = null;
  if (m.ranked && p2) {
    const key = m.game === "chess" ? "chessRating" : "cricketRating";
    const ra = p1[key];
    const rb = p2[key];
    const s1 = result === "draw" ? 0.5 : result === "p1" ? 1 : 0;
    const e1 = 1 / (1 + 10 ** ((rb - ra) / 400));
    c1 = Math.round(K * (s1 - e1));
    c2 = -c1;
  }
  const x1 = xpFor(m, o1);
  const x2 = p2 ? xpFor(m, o2) : null;

  const apply = async (id: string, xp: number, change: number | null) => {
    if (m.game === "chess") {
      await tx
        .update(users)
        .set({
          xp: sql`${users.xp} + ${xp}`,
          ...(change !== null
            ? { chessRating: sql`greatest(100, ${users.chessRating} + ${change})`, chessRanked: sql`${users.chessRanked} + 1` }
            : {}),
        })
        .where(eq(users.id, id));
    } else {
      await tx
        .update(users)
        .set({
          xp: sql`${users.xp} + ${xp}`,
          ...(change !== null
            ? { cricketRating: sql`greatest(100, ${users.cricketRating} + ${change})`, cricketRanked: sql`${users.cricketRanked} + 1` }
            : {}),
        })
        .where(eq(users.id, id));
    }
  };
  await apply(p1.id, x1, c1);
  if (p2 && x2 !== null) await apply(p2.id, x2, c2);

  const [updated] = await tx
    .update(matches)
    .set({
      status: "finished",
      result,
      endReason: reason,
      finishedAt: new Date(),
      p1RatingChange: c1,
      p2RatingChange: c2,
      p1Xp: x1,
      p2Xp: x2,
      state: (state ?? m.state) as object,
      version: m.version + 1,
    })
    .where(eq(matches.id, m.id))
    .returning();

  await awardAchievements(tx, p1.id);
  if (p2) await awardAchievements(tx, p2.id);
  return updated;
}

export async function awardAchievements(tx: Tx, userId: string) {
  const [u] = await tx.select().from(users).where(eq(users.id, userId));
  if (!u) return;
  const rows = await tx
    .select()
    .from(matches)
    .where(sql`${matches.status} = 'finished' and ${matches.mode} <> 'practice' and (${matches.player1Id} = ${userId} or ${matches.player2Id} = ${userId})`);
  const earned = new Set<string>();
  let wins = 0;
  for (const r of rows) {
    const seat = r.player1Id === userId ? "p1" : "p2";
    const won = r.result === seat;
    if (won) {
      wins++;
      earned.add(r.game === "chess" ? "chess_win" : "cricket_win");
      if (r.mode === "computer" && r.computerLevel === "hard") earned.add("beat_hard");
      if (r.mode !== "computer") earned.add("human_win");
    }
  }
  if (wins > 0) earned.add("first_win");
  if (rows.length >= 10) earned.add("games_10");
  if (u.chessRating >= 1300) earned.add("chess_1300");
  if (u.cricketRating >= 1300) earned.add("cricket_1300");
  if (levelFromXp(u.xp) >= 5) earned.add("level_5");
  if (earned.size)
    await tx
      .insert(userAchievements)
      .values([...earned].map((key) => ({ userId, key })))
      .onConflictDoNothing();
}
