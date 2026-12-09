import { Chess } from "chess.js";

export type Color = "w" | "b";

export interface ChessState {
  moves: string[]; // SAN history
  fen: string;
  whiteId: string | null;
  whiteMs: number;
  blackMs: number;
  turnStartedAt: number | null; // server epoch ms
  drawOffer: Color | null;
  lastMove: { from: string; to: string } | null;
}

export function replay(moves: string[]): Chess {
  const c = new Chess();
  for (const m of moves) c.move(m);
  return c;
}

export const PIECE_GLYPH: Record<string, string> = {
  k: "\u265A\uFE0E",
  q: "\u265B\uFE0E",
  r: "\u265C\uFE0E",
  b: "\u265D\uFE0E",
  n: "\u265E\uFE0E",
  p: "\u265F\uFE0E",
};

export const PIECE_VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** Pieces captured by each side, derived from the FEN piece placement. */
export function capturedPieces(fen: string) {
  const start: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const have = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 } as Record<string, number>, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } as Record<string, number> };
  for (const ch of fen.split(" ")[0]) {
    const lower = ch.toLowerCase();
    if (lower in start && /[a-z]/i.test(ch)) {
      const color: Color = ch === lower ? "b" : "w";
      have[color][lower]++;
    }
  }
  // capturedByWhite = black pieces missing; capturedByBlack = white pieces missing
  const order = ["q", "r", "b", "n", "p"];
  const byWhite: string[] = [];
  const byBlack: string[] = [];
  for (const p of order) {
    for (let i = 0; i < Math.max(0, start[p] - have.b[p]); i++) byWhite.push(p);
    for (let i = 0; i < Math.max(0, start[p] - have.w[p]); i++) byBlack.push(p);
  }
  const matW = byWhite.reduce((a, p) => a + PIECE_VALUE[p], 0);
  const matB = byBlack.reduce((a, p) => a + PIECE_VALUE[p], 0);
  return { byWhite, byBlack, advantage: matW - matB };
}

/** True if the colour could still deliver mate (very simple heuristic). */
export function hasMatingMaterial(fen: string, color: Color) {
  let minors = 0;
  for (const ch of fen.split(" ")[0]) {
    if (!/[a-z]/i.test(ch)) continue;
    const c: Color = ch === ch.toLowerCase() ? "b" : "w";
    if (c !== color) continue;
    const l = ch.toLowerCase();
    if (l === "p" || l === "r" || l === "q") return true;
    if (l === "n" || l === "b") minors++;
  }
  return minors >= 2;
}
