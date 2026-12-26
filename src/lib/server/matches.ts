import { and, eq, gt, isNull, ne, sql } from "drizzle-orm";
import { Chess } from "chess.js";
import { db } from "@/db";
import { challenges, matchQueue, matches, users, type Match, type User } from "@/db/schema";
import { COMPUTER_LEVEL_IDS, CRICKET_OVERS, TIME_CONTROLS, TIME_CONTROL_IDS } from "@/lib/constants";
import { replay, hasMatingMaterial, type ChessState, type Color } from "@/lib/chess/shared";
import { computerPick, initCricket, other, resolveIfReady, validPick, type CricketState, type Slot } from "@/lib/cricket/engine";
import { HttpError } from "@/lib/server/http";
import { isVerified } from "@/lib/server/auth";
import { settleMatch, type Result, type Tx } from "@/lib/server/settle";
import { resolveSquadBall, type SquadCricketState } from "@/lib/cricket/squad-engine";

const START_FEN = new Chess().fen();
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const roomCode = () => Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");

export type Game = "chess" | "cricket";

/* ------------------------------- config ------------------------------- */

export function cleanConfig(game: string, raw: unknown): Record<string, unknown> {
  const c = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  if (game === "chess") {
    const time = typeof c.time === "string" && TIME_CONTROL_IDS.includes(c.time) ? c.time : "10+0";
    return { time };
  }
  if (game === "cricket") {
    const overs = Number(c.overs);
    return { overs: (CRICKET_OVERS as readonly number[]).includes(overs) ? overs : 2 };
  }
  throw new HttpError("Unknown game.");
}

function initialState(game: string, config: Record<string, unknown>, p1: string, p2: string | null): object {
  if (game === "chess") {
    const tc = TIME_CONTROLS.find((t) => t.id === config.time) ?? TIME_CONTROLS[1];
    const whiteId = p2 && Math.random() < 0.5 ? p2 : p1;
    const st: ChessState = {
      moves: [],
      fen: START_FEN,
      whiteId,
      whiteMs: tc.ms,
      blackMs: tc.ms,
      turnStartedAt: Date.now(),
      drawOffer: null,
      lastMove: null,
    };
    return st;
  }
  return initCricket(Number(config.overs) || 2, Math.random() < 0.5 ? "p1" : "p2");
}

/* ------------------------------ creation ------------------------------ */

export async function createMatch(
  user: User,
  input: { game: string; mode: string; config?: unknown; level?: string },
): Promise<Match> {
  const game = input.game;
  if (game !== "chess" && game !== "cricket") throw new HttpError("Unknown game.");
  const config = cleanConfig(game, input.config);

  if (input.mode === "computer" || input.mode === "practice") {
    if (game === "chess") throw new HttpError("Chess against the computer is played on-device.");
    const level = COMPUTER_LEVEL_IDS.includes(input.level ?? "") ? input.level! : "medium";
    const [m] = await db
      .insert(matches)
      .values({
        game,
        mode: input.mode,
        status: "active",
        player1Id: user.id,
        computerLevel: level,
        config,
        state: initialState(game, config, user.id, null),
        startedAt: new Date(),
      })
      .returning();
    return m;
  }

  if (input.mode === "room") {
    if (!isVerified(user)) throw new HttpError("Verify your college membership to create rooms.", 403);
    await db.delete(matches).where(and(eq(matches.player1Id, user.id), eq(matches.status, "waiting")));
    for (let i = 0; i < 5; i++) {
      try {
        const [m] = await db
          .insert(matches)
          .values({ game, mode: "room", status: "waiting", collegeId: user.collegeId, roomCode: roomCode(), player1Id: user.id, config })
          .returning();
        return m;
      } catch {
        /* code collision, retry */
      }
    }
    throw new HttpError("Could not create a room, try again.", 500);
  }
  throw new HttpError("Unsupported mode.");
}

export async function joinRoom(user: User, codeRaw: string): Promise<Match> {
  if (!isVerified(user)) throw new HttpError("Verify your college membership to join rooms.", 403);
  const code = codeRaw.trim().toUpperCase();
  return db.transaction(async (tx) => {
    const [m] = await tx.select().from(matches).where(eq(matches.roomCode, code)).for("update");
    if (!m || m.status !== "waiting") throw new HttpError("Room not found or already started.", 404);
    if (m.player1Id === user.id) return m;
    if (m.collegeId !== user.collegeId) throw new HttpError("That room belongs to another college.", 403);
    const [u] = await tx
      .update(matches)
      .set({
        player2Id: user.id,
        status: "active",
        startedAt: new Date(),
        state: initialState(m.game, m.config as Record<string, unknown>, m.player1Id, user.id),
        version: m.version + 1,
      })
      .where(eq(matches.id, m.id))
      .returning();
    return u;
  });
}

export async function createDirectMatch(
  tx: Tx,
  a: string,
  b: string,
  game: string,
  config: Record<string, unknown>,
  collegeId: string | null,
): Promise<Match> {
  const [m] = await tx
    .insert(matches)
    .values({
      game,
      mode: "friend",
      status: "active",
      collegeId,
      player1Id: a,
      player2Id: b,
      config,
      state: initialState(game, config, a, b),
      startedAt: new Date(),
    })
    .returning();
  return m;
}

/** Idempotent quick-match call: enroll, refresh and try to pair. */
export async function quickMatch(user: User, gameRaw: string, rawConfig: unknown): Promise<{ matchId?: string; queued?: boolean }> {
  if (!isVerified(user)) throw new HttpError("Verify your college membership to play Quick Match.", 403);
  if (gameRaw !== "chess" && gameRaw !== "cricket") throw new HttpError("Unknown game.");
  const game: Game = gameRaw;
  const config = cleanConfig(game, rawConfig);
  const configKey = game === "chess" ? String(config.time) : String(config.overs);
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"mm:" + game}))`);
    const [mine] = await tx.select().from(matchQueue).where(and(eq(matchQueue.userId, user.id), eq(matchQueue.game, game)));
    if (mine?.matchId) {
      await tx.delete(matchQueue).where(eq(matchQueue.id, mine.id));
      return { matchId: mine.matchId };
    }
    const fresh = new Date(Date.now() - 12_000);
    const [opp] = await tx
      .select()
      .from(matchQueue)
      .where(
        and(
          eq(matchQueue.game, game),
          eq(matchQueue.configKey, configKey),
          eq(matchQueue.collegeId, user.collegeId!),
          isNull(matchQueue.matchId),
          ne(matchQueue.userId, user.id),
          gt(matchQueue.createdAt, fresh),
        ),
      )
      .orderBy(matchQueue.createdAt)
      .limit(1);
    if (opp) {
      const [m] = await tx
        .insert(matches)
        .values({
          game,
          mode: "quick",
          status: "active",
          ranked: true,
          collegeId: user.collegeId,
          player1Id: opp.userId,
          player2Id: user.id,
          config,
          state: initialState(game, config, opp.userId, user.id),
          startedAt: new Date(),
        })
        .returning();
      await tx.update(matchQueue).set({ matchId: m.id }).where(eq(matchQueue.id, opp.id));
      if (mine) await tx.delete(matchQueue).where(eq(matchQueue.id, mine.id));
      return { matchId: m.id };
    }
    if (mine) await tx.update(matchQueue).set({ createdAt: new Date(), configKey }).where(eq(matchQueue.id, mine.id));
    else await tx.insert(matchQueue).values({ userId: user.id, game, configKey, collegeId: user.collegeId! });
    return { queued: true };
  });
}

export async function cancelQuick(userId: string) {
  await db.delete(matchQueue).where(and(eq(matchQueue.userId, userId), isNull(matchQueue.matchId)));
}

/** Records a finished on-device chess game vs the computer after validating it server-side. */
export async function recordSoloChess(
  user: User,
  input: { level: string; color: Color; result: "win" | "loss" | "draw"; moves: string[]; resigned: boolean },
) {
  if (!COMPUTER_LEVEL_IDS.includes(input.level)) throw new HttpError("Unknown level.");
  if (input.moves.length < 2 || input.moves.length > 600) throw new HttpError("Invalid game.");
  let chess: Chess;
  try {
    chess = replay(input.moves);
  } catch {
    throw new HttpError("Illegal move list.");
  }
  const humanTurn = chess.turn() === input.color;
  if (input.result === "win") {
    if (!chess.isCheckmate() || humanTurn) throw new HttpError("Result does not match the final position.");
  } else if (input.result === "draw") {
    if (!chess.isDraw()) throw new HttpError("Result does not match the final position.");
  } else if (!input.resigned && !(chess.isCheckmate() && humanTurn)) {
    throw new HttpError("Result does not match the final position.");
  }
  const result: Result = input.result === "win" ? "p1" : input.result === "loss" ? "p2" : "draw";
  return db.transaction(async (tx) => {
    const [m] = await tx
      .insert(matches)
      .values({
        game: "chess",
        mode: "computer",
        status: "active",
        player1Id: user.id,
        computerLevel: input.level,
        config: { color: input.color },
        state: { moves: input.moves, fen: chess.fen(), whiteId: input.color === "w" ? user.id : null },
        startedAt: new Date(),
      })
      .returning();
    const reason = input.resigned ? "resignation" : chess.isCheckmate() ? "checkmate" : "draw";
    return settleMatch(tx, m, result, reason);
  });
}

/* -------------------------------- views ------------------------------- */

export interface PlayerInfo {
  id: string;
  username: string;
  displayName: string;
  avatar: string;
  rating: number;
}

async function playerInfo(id: string | null, game: string): Promise<PlayerInfo | null> {
  if (!id) return null;
  const [u] = await db.select().from(users).where(eq(users.id, id));
  if (!u) return null;
  return { id: u.id, username: u.username, displayName: u.displayName, avatar: u.avatar, rating: game === "chess" ? u.chessRating : u.cricketRating };
}

function seatOf(m: Match, userId: string): Slot | null {
  return m.player1Id === userId ? "p1" : m.player2Id === userId ? "p2" : null;
}

export async function getView(userId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError("Match not found.", 404);
  let [m] = await db.select().from(matches).where(eq(matches.id, id));
  if (!m) throw new HttpError("Match not found.", 404);
  const seat = seatOf(m, userId);
  if (!seat) throw new HttpError("You are not a player in this match.", 403);

  if (m.status === "active" && m.game === "chess" && chessTimedOut(m.state as ChessState, Date.now())) {
    await db.transaction(async (tx) => {
      const [locked] = await tx.select().from(matches).where(eq(matches.id, id)).for("update");
      if (locked.status === "active") await applyChessTimeout(tx, locked);
    });
    [m] = await db.select().from(matches).where(eq(matches.id, id));
  }

  const [p1, p2] = await Promise.all([playerInfo(m.player1Id, m.game), playerInfo(m.player2Id, m.game)]);
  let state: unknown = m.state;
  if (m.game === "cricket") {
    if ((m.config as Record<string, unknown>)?.format === "squad") {
      const s = m.state as SquadCricketState;
      state = { ...s, picks: { p1: s.picks?.p1 !== undefined, p2: s.picks?.p2 !== undefined }, myPick: s.picks?.[seat] ?? null };
    } else {
      const s = m.state as CricketState;
      state = { ...s, picks: { p1: s.picks?.p1 !== undefined, p2: s.picks?.p2 !== undefined }, myPick: s.picks?.[seat] ?? null };
    }
  }
  let rematch: { status: string; matchId: string | null; fromMe: boolean } | null = null;
  if (m.status === "finished") {
    const [r] = await db
      .select()
      .from(challenges)
      .where(sql`${challenges.config}->>'rematchOf' = ${m.id}`)
      .limit(1);
    if (r) rematch = { status: r.status, matchId: r.matchId, fromMe: r.fromUserId === userId };
  }
  return {
    id: m.id,
    game: m.game,
    mode: m.mode,
    status: m.status,
    ranked: m.ranked,
    roomCode: m.roomCode,
    config: m.config as Record<string, unknown>,
    version: m.version,
    result: m.result,
    endReason: m.endReason,
    computerLevel: m.computerLevel,
    yourSeat: seat,
    players: { p1, p2 },
    state,
    serverNow: Date.now(),
    ratingChange: { p1: m.p1RatingChange, p2: m.p2RatingChange },
    xp: { p1: m.p1Xp, p2: m.p2Xp },
    rematch,
  };
}

/* ------------------------------- chess -------------------------------- */

function chessTimedOut(st: ChessState, now: number): Color | null {
  if (!st.turnStartedAt) return null;
  const turn = st.fen.split(" ")[1] as Color;
  const rem = (turn === "w" ? st.whiteMs : st.blackMs) - (now - st.turnStartedAt);
  return rem <= 0 ? turn : null;
}

const colorSeat = (m: Match, st: ChessState, c: Color): Slot => {
  const whiteSeat: Slot = st.whiteId === m.player1Id ? "p1" : "p2";
  return c === "w" ? whiteSeat : other(whiteSeat);
};

async function applyChessTimeout(tx: Tx, m: Match) {
  const st = m.state as ChessState;
  const loser = chessTimedOut(st, Date.now());
  if (!loser) return m;
  const winner: Color = loser === "w" ? "b" : "w";
  const draw = !hasMatingMaterial(st.fen, winner);
  const next: ChessState = { ...st, turnStartedAt: null, drawOffer: null, [loser === "w" ? "whiteMs" : "blackMs"]: 0 };
  return settleMatch(tx, m, draw ? "draw" : colorSeat(m, st, winner), draw ? "timeout vs insufficient material" : "timeout", next);
}

async function chessAction(tx: Tx, m: Match, userId: string, seat: Slot, a: Record<string, unknown>) {
  const st = m.state as ChessState;
  const myColor: Color = st.whiteId === userId ? "w" : "b";
  const type = String(a.type);

  if (type === "resign") {
    await settleMatch(tx, m, other(seat), "resignation", { ...st, turnStartedAt: null });
    return;
  }
  if (type === "offerDraw") {
    if (st.drawOffer === myColor) throw new HttpError("Draw already offered.", 409);
    await tx.update(matches).set({ state: { ...st, drawOffer: myColor }, version: m.version + 1 }).where(eq(matches.id, m.id));
    return;
  }
  if (type === "declineDraw") {
    if (!st.drawOffer || st.drawOffer === myColor) throw new HttpError("No draw offer to decline.", 409);
    await tx.update(matches).set({ state: { ...st, drawOffer: null }, version: m.version + 1 }).where(eq(matches.id, m.id));
    return;
  }
  if (type === "acceptDraw") {
    if (!st.drawOffer || st.drawOffer === myColor) throw new HttpError("No draw offer to accept.", 409);
    await settleMatch(tx, m, "draw", "agreement", { ...st, turnStartedAt: null, drawOffer: null });
    return;
  }
  if (type !== "move") throw new HttpError("Unknown action.");

  if (a.expectedVersion !== m.version) throw new HttpError("The board changed. Refreshing…", 409);
  const from = String(a.from);
  const to = String(a.to);
  const promotion = a.promotion === undefined ? undefined : String(a.promotion);
  if (!/^[a-h][1-8]$/.test(from) || !/^[a-h][1-8]$/.test(to) || (promotion && !/^[qrbn]$/.test(promotion)))
    throw new HttpError("Invalid move.");

  const chess = replay(st.moves);
  if (chess.turn() !== myColor) throw new HttpError("It is not your turn.", 409);
  const now = Date.now();
  const elapsed = st.turnStartedAt ? now - st.turnStartedAt : 0;
  const remaining = (myColor === "w" ? st.whiteMs : st.blackMs) - elapsed;
  if (remaining <= 0) {
    await applyChessTimeout(tx, m);
    return;
  }
  let move;
  try {
    move = chess.move({ from, to, promotion });
  } catch {
    throw new HttpError("Illegal move.");
  }
  const next: ChessState = {
    moves: [...st.moves, move.san],
    fen: chess.fen(),
    whiteId: st.whiteId,
    whiteMs: myColor === "w" ? remaining : st.whiteMs,
    blackMs: myColor === "b" ? remaining : st.blackMs,
    turnStartedAt: now,
    drawOffer: null,
    lastMove: { from: move.from, to: move.to },
  };

  let end: { result: Result; reason: string } | null = null;
  if (chess.isCheckmate()) end = { result: colorSeat(m, st, myColor), reason: "checkmate" };
  else if (chess.isStalemate()) end = { result: "draw", reason: "stalemate" };
  else if (chess.isInsufficientMaterial()) end = { result: "draw", reason: "insufficient material" };
  else if (chess.isThreefoldRepetition()) end = { result: "draw", reason: "threefold repetition" };
  else if (chess.isDrawByFiftyMoves()) end = { result: "draw", reason: "fifty-move rule" };
  else if (chess.isDraw()) end = { result: "draw", reason: "draw" };

  if (end) await settleMatch(tx, m, end.result, end.reason, { ...next, turnStartedAt: null });
  else await tx.update(matches).set({ state: next, version: m.version + 1 }).where(eq(matches.id, m.id));
}

/* ------------------------------- cricket ------------------------------ */

async function squadCricketAction(tx: Tx, m: Match, seat: Slot, a: Record<string, unknown>) {
  const st = m.state as SquadCricketState;
  if (a.type === "resign") {
    await settleMatch(tx, m, other(seat), "forfeit");
    return;
  }
  if (a.type !== "pick") throw new HttpError("Unknown action.");
  const n = a.n;
  if (!validPick(n)) throw new HttpError("Pick a number from 1 to 6.");
  if (st.picks[seat] !== undefined) throw new HttpError("You already locked in this ball.", 409);
  const working: SquadCricketState = { ...st, picks: { ...st.picks, [seat]: n } };
  const res = resolveSquadBall(working);
  if (res.result) await settleMatch(tx, m, res.result, res.result === "draw" ? "tie" : "innings complete", res.state);
  else await tx.update(matches).set({ state: res.state, version: m.version + 1 }).where(eq(matches.id, m.id));
}

async function cricketAction(tx: Tx, m: Match, seat: Slot, a: Record<string, unknown>) {
  const st = m.state as CricketState;
  const type = String(a.type);
  if (type === "resign") {
    await settleMatch(tx, m, other(seat), "forfeit");
    return;
  }
  if (type !== "pick") throw new HttpError("Unknown action.");
  const n = a.n;
  if (!validPick(n)) throw new HttpError("Pick a number from 1 to 6.");
  if (st.picks[seat] !== undefined) throw new HttpError("You already locked in this ball.", 409);
  const working: CricketState = { ...st, picks: { ...st.picks, [seat]: n } };
  if (!m.player2Id) working.picks.p2 = computerPick(working, "p2", m.computerLevel ?? "medium");
  const res = resolveIfReady(working);
  if (res.result) await settleMatch(tx, m, res.result, res.result === "draw" ? "tie" : "innings complete", res.state);
  else await tx.update(matches).set({ state: res.state, version: m.version + 1 }).where(eq(matches.id, m.id));
}

/* ------------------------------ dispatcher ---------------------------- */

export async function act(userId: string, id: string, action: Record<string, unknown>) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError("Match not found.", 404);
  if (action.type === "rematch") return rematch(userId, id);
  await db.transaction(async (tx) => {
    const [m] = await tx.select().from(matches).where(eq(matches.id, id)).for("update");
    if (!m) throw new HttpError("Match not found.", 404);
    const seat = seatOf(m, userId);
    if (!seat) throw new HttpError("You are not a player in this match.", 403);
    if (action.type === "cancel") {
      if (m.status !== "waiting" || seat !== "p1") throw new HttpError("Nothing to cancel.", 409);
      await tx.delete(matches).where(eq(matches.id, id));
      return;
    }
    if (m.status !== "active") throw new HttpError("This match is not in progress.", 409);
    if (m.game === "chess") await chessAction(tx, m, userId, seat, action);
    else if ((m.config as Record<string, unknown>)?.format === "squad") await squadCricketAction(tx, m, seat, action);
    else await cricketAction(tx, m, seat, action);
  });
  return { ok: true };
}

async function rematch(userId: string, id: string) {
  const [m] = await db.select().from(matches).where(eq(matches.id, id));
  if (!m || m.status !== "finished") throw new HttpError("Match is not finished.", 409);
  if ((m.config as Record<string, unknown>)?.format === "squad") throw new HttpError("Start a new full-squad match from your completed auction room.");
  const seat = seatOf(m, userId);
  if (!seat) throw new HttpError("You are not a player in this match.", 403);
  if (m.game === "chess" && m.mode === "computer") throw new HttpError("Start a new game from the lobby.");
  if (!m.player2Id) {
    const [n] = await db
      .insert(matches)
      .values({ game: m.game, mode: m.mode, status: "active", player1Id: userId, computerLevel: m.computerLevel, config: m.config as object, state: initialState(m.game, m.config as Record<string, unknown>, userId, null), startedAt: new Date() })
      .returning();
    return { matchId: n.id };
  }
  const opp = seat === "p1" ? m.player2Id : m.player1Id;
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"rm:" + id}))`);
    const [existing] = await tx.select().from(challenges).where(sql`${challenges.config}->>'rematchOf' = ${id}`).limit(1);
    if (existing) {
      if (existing.status === "pending" && existing.toUserId === userId) {
        const n = await createDirectMatch(tx, userId, existing.fromUserId, m.game, m.config as Record<string, unknown>, m.collegeId);
        await tx.update(challenges).set({ status: "accepted", matchId: n.id }).where(eq(challenges.id, existing.id));
        return { matchId: n.id };
      }
      return { matchId: existing.matchId ?? undefined, pending: true };
    }
    await tx.insert(challenges).values({ fromUserId: userId, toUserId: opp, game: m.game, config: { ...(m.config as object), rematchOf: id } });
    return { pending: true };
  });
}
