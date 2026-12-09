"use client";

import { useEffect, useMemo, useState } from "react";
import { Chess, type Square } from "chess.js";
import { PIECE_GLYPH, type Color } from "@/lib/chess/shared";

const FILES = "abcdefgh";

export interface BoardMove {
  from: string;
  to: string;
  promotion?: string;
}

export function ChessBoard({
  fen,
  orientation,
  lastMove,
  myColor,
  disabled,
  onMove,
  hint,
}: {
  fen: string;
  orientation: Color;
  lastMove: { from: string; to: string } | null;
  /** which colour this user may move: a colour, or "both" (local analysis) */
  myColor: Color | "both";
  disabled?: boolean;
  onMove: (m: BoardMove) => void;
  hint?: { from: string; to: string } | null;
}) {
  const chess = useMemo(() => new Chess(fen), [fen]);
  const [selected, setSelected] = useState<string | null>(null);
  const [promo, setPromo] = useState<{ from: string; to: string } | null>(null);

  useEffect(() => {
    setSelected(null);
    setPromo(null);
  }, [fen]);

  const turn = chess.turn();
  const canMove = !disabled && (myColor === "both" || myColor === turn);
  const targets = useMemo(() => {
    if (!selected) return new Map<string, boolean>();
    const m = new Map<string, boolean>();
    for (const mv of chess.moves({ square: selected as Square, verbose: true })) m.set(mv.to, !!mv.captured || mv.flags.includes("e"));
    return m;
  }, [selected, chess]);

  const kingInCheck = chess.inCheck() ? chess.board().flat().find((p) => p && p.type === "k" && p.color === turn)?.square : null;

  function click(sq: string) {
    if (!canMove) return;
    if (selected && targets.has(sq)) {
      const piece = chess.get(selected as Square);
      const toRank = sq[1];
      if (piece?.type === "p" && ((piece.color === "w" && toRank === "8") || (piece.color === "b" && toRank === "1"))) {
        setPromo({ from: selected, to: sq });
        return;
      }
      onMove({ from: selected, to: sq });
      setSelected(null);
      return;
    }
    const p = chess.get(sq as Square);
    if (p && p.color === turn && (myColor === "both" || p.color === myColor)) setSelected(sq === selected ? null : sq);
    else setSelected(null);
  }

  const rows = [];
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const file = orientation === "w" ? f : 7 - f;
      const rank = orientation === "w" ? 8 - r : r + 1;
      const sq = `${FILES[file]}${rank}`;
      const piece = chess.get(sq as Square);
      const dark = (file + rank) % 2 === 1;
      const isLast = lastMove && (lastMove.from === sq || lastMove.to === sq);
      const isHint = hint && (hint.from === sq || hint.to === sq);
      const legal = targets.get(sq);
      rows.push(
        <button
          key={sq}
          type="button"
          onClick={() => click(sq)}
          aria-label={`${sq}${piece ? ` ${piece.color === "w" ? "white" : "black"} ${piece.type}` : ""}`}
          className="board-sq"
          style={{ background: dark ? "#2d6a4a" : "#cddac3" }}
        >
          {isLast && <span className="absolute inset-0 bg-lime/45" />}
          {isHint && <span className="absolute inset-0 bg-violet/60" />}
          {selected === sq && <span className="absolute inset-0 bg-lime/70" />}
          {kingInCheck === sq && <span className="absolute inset-0" style={{ background: "radial-gradient(circle, rgba(255,60,60,.95) 0%, rgba(255,60,60,0) 72%)" }} />}
          {f === 0 && <span className={`absolute left-0.5 top-0 text-[10px] font-extrabold ${dark ? "text-[#cddac3]" : "text-[#2d6a4a]"}`}>{rank}</span>}
          {r === 7 && <span className={`absolute bottom-0 right-0.5 text-[10px] font-extrabold ${dark ? "text-[#cddac3]" : "text-[#2d6a4a]"}`}>{FILES[file]}</span>}
          {piece && <span className={`piece relative ${piece.color === "w" ? "piece-w" : "piece-b"} ${selected === sq ? "scale-110" : ""}`}>{PIECE_GLYPH[piece.type]}</span>}
          {legal !== undefined &&
            (legal ? (
              <span className="absolute inset-[6%] rounded-full border-[5px] border-black/35" />
            ) : (
              <span className="absolute h-[28%] w-[28%] rounded-full bg-black/35" />
            ))}
        </button>,
      );
    }
  }

  return (
    <div className="relative w-full select-none overflow-hidden rounded-xl border-2 border-forest-2 shadow-[0_10px_40px_rgba(0,0,0,0.5)]">
      <div className="grid grid-cols-8">{rows}</div>
      {promo && (
        <div className="absolute inset-0 z-10 grid place-items-center bg-black/70">
          <div className="pop rounded-2xl border border-line bg-panel p-4">
            <p className="mb-3 text-center text-sm font-black uppercase tracking-widest text-muted">Promote to</p>
            <div className="flex gap-2">
              {["q", "r", "b", "n"].map((p) => (
                <button
                  key={p}
                  className="grid h-16 w-16 place-items-center rounded-xl bg-forest-2 hover:bg-lime/30"
                  onClick={() => {
                    onMove({ ...promo, promotion: p });
                    setPromo(null);
                    setSelected(null);
                  }}
                >
                  <span className={`text-5xl leading-none ${turn === "w" ? "piece-w" : "piece-b"}`} style={{ WebkitTextStroke: turn === "w" ? "1px #000" : "1px #ddd" }}>
                    {PIECE_GLYPH[p]}
                  </span>
                </button>
              ))}
              <button className="btn btn-ghost !min-h-16 !px-3" onClick={() => setPromo(null)} aria-label="Cancel">
                ✕
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
