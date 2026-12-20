import { and, desc, eq, gt, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { challenges, colleges, departments, friendships, matches, userAchievements, users, type User } from "@/db/schema";
import { communityPosts } from "@/db/community-schema";
import { GAME_LABEL } from "@/lib/constants";

export interface HistoryItem {
  id: string;
  game: string;
  mode: string;
  outcome: "win" | "loss" | "draw";
  opponent: string;
  opponentAvatar: string | null;
  ratingChange: number | null;
  xp: number | null;
  reason: string | null;
  finishedAt: Date;
}

export async function getHistory(userId: string, limit = 50): Promise<HistoryItem[]> {
  const rows = await db
    .select()
    .from(matches)
    .where(and(eq(matches.status, "finished"), or(eq(matches.player1Id, userId), eq(matches.player2Id, userId))))
    .orderBy(desc(matches.finishedAt))
    .limit(limit);
  const oppIds = [...new Set(rows.map((r) => (r.player1Id === userId ? r.player2Id : r.player1Id)).filter((x): x is string => !!x))];
  const opps = oppIds.length ? await db.select().from(users).where(inArray(users.id, oppIds)) : [];
  const byId = new Map(opps.map((o) => [o.id, o]));
  return rows.map((r) => {
    const seat = r.player1Id === userId ? "p1" : "p2";
    const oppId = seat === "p1" ? r.player2Id : r.player1Id;
    const opp = oppId ? byId.get(oppId) : null;
    return {
      id: r.id,
      game: r.game,
      mode: r.mode,
      outcome: r.result === "draw" ? "draw" : r.result === seat ? "win" : "loss",
      opponent: opp ? opp.displayName : `Computer${r.computerLevel ? ` (${r.computerLevel})` : ""}`,
      opponentAvatar: opp?.avatar ?? null,
      ratingChange: seat === "p1" ? r.p1RatingChange : r.p2RatingChange,
      xp: seat === "p1" ? r.p1Xp : r.p2Xp,
      reason: r.endReason,
      finishedAt: r.finishedAt ?? r.createdAt,
    };
  });
}

/** 1-based college rank in a game, or null if the player has no ranked games yet. */
export async function rankIn(u: User, game: "chess" | "cricket"): Promise<number | null> {
  if (!u.collegeId || u.verification !== "verified") return null;
  const rating = game === "chess" ? users.chessRating : users.cricketRating;
  const played = game === "chess" ? users.chessRanked : users.cricketRanked;
  if ((game === "chess" ? u.chessRanked : u.cricketRanked) === 0) return null;
  const mine = game === "chess" ? u.chessRating : u.cricketRating;
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(users)
    .where(and(eq(users.collegeId, u.collegeId), eq(users.verification, "verified"), gt(played, 0), gt(rating, mine)));
  return (r?.n ?? 0) + 1;
}

export async function getStats(userId: string) {
  const rows = await db
    .select({ game: matches.game, p1: matches.player1Id, result: matches.result })
    .from(matches)
    .where(and(eq(matches.status, "finished"), sql`${matches.mode} <> 'practice'`, or(eq(matches.player1Id, userId), eq(matches.player2Id, userId))));
  const s = { total: 0, wins: 0, losses: 0, draws: 0, chess: { total: 0, wins: 0 }, cricket: { total: 0, wins: 0 } };
  for (const r of rows) {
    const seat = r.p1 === userId ? "p1" : "p2";
    s.total++;
    const g = r.game === "chess" ? s.chess : s.cricket;
    g.total++;
    if (r.result === "draw") s.draws++;
    else if (r.result === seat) {
      s.wins++;
      g.wins++;
    } else s.losses++;
  }
  return s;
}

export async function getAchievements(userId: string) {
  return db.select().from(userAchievements).where(eq(userAchievements.userId, userId)).orderBy(desc(userAchievements.earnedAt));
}

export async function getCollegeName(collegeId: string | null) {
  if (!collegeId) return null;
  const [c] = await db.select().from(colleges).where(eq(colleges.id, collegeId));
  return c?.name ?? null;
}

export async function getDepartmentName(id: string | null) {
  if (!id) return null;
  const [d] = await db.select().from(departments).where(eq(departments.id, id));
  return d?.name ?? null;
}

export async function getIncomingChallenges(userId: string) {
  const rows = await db
    .select({ c: challenges, from: users })
    .from(challenges)
    .innerJoin(users, eq(users.id, challenges.fromUserId))
    .where(and(eq(challenges.toUserId, userId), eq(challenges.status, "pending")))
    .orderBy(desc(challenges.createdAt))
    .limit(20);
  return rows.map(({ c, from }) => ({
    id: c.id,
    game: c.game,
    config: c.config as Record<string, unknown>,
    isRematch: !!(c.config as Record<string, unknown>).rematchOf,
    fromName: from.displayName,
    fromUsername: from.username,
    fromAvatar: from.avatar,
    createdAt: c.createdAt,
  }));
}

export async function getHome(user: User) {
  const [recent, stats, achievements, incoming, chessRank, cricketRank, college] = await Promise.all([
    getHistory(user.id, 5),
    getStats(user.id),
    getAchievements(user.id),
    getIncomingChallenges(user.id),
    rankIn(user, "chess"),
    rankIn(user, "cricket"),
    getCollegeName(user.collegeId),
  ]);
  const [active] = await db
    .select({ id: matches.id, game: matches.game, mode: matches.mode })
    .from(matches)
    .where(and(eq(matches.status, "active"), sql`${matches.mode} not in ('computer','practice')`, or(eq(matches.player1Id, user.id), eq(matches.player2Id, user.id))))
    .orderBy(desc(matches.startedAt))
    .limit(1);
  return { recent, stats, achievements, incoming, chessRank, cricketRank, college, active: active ?? null };
}

export async function getLeaderboard(user: User, game: "chess" | "cricket") {
  if (!user.collegeId || user.verification !== "verified") return [];
  const rating = game === "chess" ? users.chessRating : users.cricketRating;
  const played = game === "chess" ? users.chessRanked : users.cricketRanked;
  return db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      avatar: users.avatar,
      xp: users.xp,
      rating,
      played,
    })
    .from(users)
    .where(and(eq(users.collegeId, user.collegeId), eq(users.verification, "verified"), gt(played, 0)))
    .orderBy(desc(rating), users.username)
    .limit(50);
}

export async function getFriends(user: User) {
  const rows = await db
    .select()
    .from(friendships)
    .where(or(eq(friendships.requesterId, user.id), eq(friendships.addresseeId, user.id)));
  const ids = rows.map((r) => (r.requesterId === user.id ? r.addresseeId : r.requesterId));
  const people = ids.length ? await db.select().from(users).where(inArray(users.id, ids)) : [];
  const byId = new Map(people.map((p) => [p.id, p]));
  const shape = (f: (typeof rows)[number]) => {
    const otherId = f.requesterId === user.id ? f.addresseeId : f.requesterId;
    const p = byId.get(otherId)!;
    return { fid: f.id, id: p.id, username: p.username, displayName: p.displayName, avatar: p.avatar, chessRating: p.chessRating, cricketRating: p.cricketRating };
  };
  const out = await db
    .select({ c: challenges, to: users })
    .from(challenges)
    .innerJoin(users, eq(users.id, challenges.toUserId))
    .where(and(eq(challenges.fromUserId, user.id), eq(challenges.status, "pending")));
  return {
    friends: rows.filter((r) => r.status === "accepted").map(shape),
    incoming: rows.filter((r) => r.status === "pending" && r.addresseeId === user.id).map(shape),
    outgoing: rows.filter((r) => r.status === "pending" && r.requesterId === user.id).map(shape),
    incomingChallenges: await getIncomingChallenges(user.id),
    outgoingChallenges: out.map(({ c, to }) => ({ id: c.id, game: c.game, toName: to.displayName })),
  };
}

export async function getProfile(username: string, viewerCollegeId: string | null = null) {
  const [u] = await db.select().from(users).where(eq(users.username, username.toLowerCase())).limit(1);
  if (!u) return null;
  const [stats, achievements, college, department, history, chessRank, cricketRank, posts] = await Promise.all([
    getStats(u.id),
    getAchievements(u.id),
    getCollegeName(u.collegeId),
    getDepartmentName(u.departmentId),
    getHistory(u.id, 6),
    rankIn(u, "chess"),
    rankIn(u, "cricket"),
    db.select({ id: communityPosts.id, body: communityPosts.body, category: communityPosts.category, createdAt: communityPosts.createdAt }).from(communityPosts).where(and(eq(communityPosts.authorId, u.id), viewerCollegeId ? or(eq(communityPosts.scope, "global"), and(eq(communityPosts.scope, "college"), eq(communityPosts.collegeId, viewerCollegeId))) : eq(communityPosts.scope, "global"))).orderBy(desc(communityPosts.createdAt)).limit(6),
  ]);
  return { u, stats, achievements, college, department, history, chessRank, cricketRank, posts };
}

export const gameLabel = (g: string) => GAME_LABEL[g] ?? g;
