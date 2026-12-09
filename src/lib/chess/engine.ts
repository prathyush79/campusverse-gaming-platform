import { Chess, type Move } from "chess.js";

/**
 * Computer opponent. Legal moves only (chess.js generates them) with an
 * alpha-beta negamax search whose depth, time budget and noise vary by level.
 */

const VAL: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

const PST_PAWN = [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0];
const PST_KNIGHT = [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50];
const PST_BISHOP = [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20];
const PST_ROOK = [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0];
const PST_QUEEN = [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20];
const PST_KING = [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20];
const PST: Record<string, number[]> = { p: PST_PAWN, n: PST_KNIGHT, b: PST_BISHOP, r: PST_ROOK, q: PST_QUEEN, k: PST_KING };

/** Static evaluation in centipawns, from the side to move's perspective. */
function evaluate(chess: Chess): number {
  let score = 0;
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const sq = board[r][f];
      if (!sq) continue;
      const idx = sq.color === "w" ? r * 8 + f : (7 - r) * 8 + f;
      const v = VAL[sq.type] + PST[sq.type][idx];
      score += sq.color === "w" ? v : -v;
    }
  }
  return chess.turn() === "w" ? score : -score;
}

function orderMoves(moves: Move[]): Move[] {
  return moves
    .map((m) => {
      let s = 0;
      if (m.captured) s += 10 * VAL[m.captured] - VAL[m.piece] / 10 + 1000;
      if (m.promotion) s += 800;
      if (m.san.includes("+")) s += 50;
      return { m, s };
    })
    .sort((a, b) => b.s - a.s)
    .map((x) => x.m);
}

interface Ctx {
  deadline: number;
  nodes: number;
  timeUp: boolean;
}

const MATE = 100000;

function quiesce(chess: Chess, alpha: number, beta: number, qd: number, ctx: Ctx): number {
  const stand = evaluate(chess);
  if (qd <= 0) return stand;
  if (stand >= beta) return beta;
  if (stand > alpha) alpha = stand;
  const caps = orderMoves(chess.moves({ verbose: true }).filter((m) => m.captured || m.promotion));
  for (const m of caps) {
    chess.move(m);
    const sc = -quiesce(chess, -beta, -alpha, qd - 1, ctx);
    chess.undo();
    if (sc >= beta) return beta;
    if (sc > alpha) alpha = sc;
  }
  return alpha;
}

function negamax(chess: Chess, depth: number, alpha: number, beta: number, ply: number, qd: number, ctx: Ctx): number {
  if (++ctx.nodes % 200 === 0 && Date.now() > ctx.deadline) ctx.timeUp = true;
  if (ctx.timeUp) return 0;
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return chess.isCheckmate() ? -MATE + ply : 0;
  if (depth <= 0) return quiesce(chess, alpha, beta, qd, ctx);
  let best = -Infinity;
  for (const m of orderMoves(moves)) {
    chess.move(m);
    const sc = -negamax(chess, depth - 1, -beta, -alpha, ply + 1, qd, ctx);
    chess.undo();
    if (ctx.timeUp) return 0;
    if (sc > best) best = sc;
    if (sc > alpha) alpha = sc;
    if (alpha >= beta) break;
  }
  return best;
}

export interface EngineMove {
  from: string;
  to: string;
  promotion?: string;
}

const CONFIG: Record<string, { depth: number; qd: number; ms: number; noise: number }> = {
  easy: { depth: 1, qd: 0, ms: 400, noise: 140 },
  medium: { depth: 2, qd: 2, ms: 900, noise: 25 },
  hard: { depth: 4, qd: 4, ms: 2200, noise: 0 },
};

function toEngineMove(m: Move): EngineMove {
  return { from: m.from, to: m.to, promotion: m.promotion };
}

/** Pick the computer's move for a position. Always returns a legal move. */
export function chooseMove(fen: string, level: string): EngineMove | null {
  const chess = new Chess(fen);
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return null;

  if (level === "beginner") {
    // Mostly random; sometimes grabs a free capture or gives check.
    const caps = moves.filter((m) => m.captured);
    if (caps.length && Math.random() < 0.35) return toEngineMove(caps[Math.floor(Math.random() * caps.length)]);
    return toEngineMove(moves[Math.floor(Math.random() * moves.length)]);
  }

  const cfg = CONFIG[level] ?? CONFIG.medium;
  const ctx: Ctx = { deadline: Date.now() + cfg.ms, nodes: 0, timeUp: false };
  let bestMoves = orderMoves(moves);
  let bestScores = new Map<string, number>();

  for (let d = 1; d <= cfg.depth; d++) {
    const scores = new Map<string, number>();
    let alpha = -Infinity;
    for (const m of bestMoves) {
      chess.move(m);
      const sc = -negamax(chess, d - 1, -Infinity, -alpha, 1, cfg.qd, ctx);
      chess.undo();
      if (ctx.timeUp) break;
      scores.set(m.san, sc);
      if (sc > alpha) alpha = sc;
    }
    if (ctx.timeUp) break;
    bestScores = scores;
    bestMoves = [...bestMoves].sort((a, b) => (scores.get(b.san) ?? 0) - (scores.get(a.san) ?? 0));
  }

  let pick = bestMoves[0];
  let top = -Infinity;
  for (const m of bestMoves) {
    const base = bestScores.get(m.san);
    if (base === undefined) continue;
    const sc = base + (cfg.noise ? (Math.random() - 0.5) * 2 * cfg.noise : 0);
    if (sc > top) {
      top = sc;
      pick = m;
    }
  }
  return toEngineMove(pick);
}
