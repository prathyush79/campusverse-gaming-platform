"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Chess } from "chess.js";
import { ChessBoard, type BoardMove } from "@/components/ChessBoard";
import { GameShell, MoveList, PlayerBar, ResultCard } from "@/components/GameBits";
import { capturedPieces, type Color } from "@/lib/chess/shared";
import { requestMove } from "@/lib/chess/engineClient";
import { api } from "@/lib/client/api";

interface Props {
  level: string;
  color: Color;
  mode: "computer" | "practice";
  meName: string;
  meAvatar: string;
  meRating: number;
}

type End = { outcome: "win" | "loss" | "draw"; reason: string; resigned: boolean };

export function SoloChess({ level, color, mode, meName, meAvatar, meRating }: Props) {
  const router = useRouter();
  const game = useRef(new Chess());
  const [fen, setFen] = useState(game.current.fen());
  const [moves, setMoves] = useState<string[]>([]);
  const [last, setLast] = useState<{ from: string; to: string } | null>(null);
  const [thinking, setThinking] = useState(false);
  const [end, setEnd] = useState<End | null>(null);
  const [hint, setHint] = useState<{ from: string; to: string } | null>(null);
  const [saved, setSaved] = useState<{ xp: number } | null>(null);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [confirmResign, setConfirmResign] = useState(false);
  const cColor: Color = color === "w" ? "b" : "w";

  const sync = useCallback(() => {
    const h = game.current.history({ verbose: true });
    setFen(game.current.fen());
    setMoves(h.map((m) => m.san));
    setLast(h.length ? { from: h[h.length - 1].from, to: h[h.length - 1].to } : null);
    setHint(null);
  }, []);

  const checkEnd = useCallback(
    (moverColor: Color) => {
      const g = game.current;
      if (g.isCheckmate()) setEnd({ outcome: moverColor === color ? "win" : "loss", reason: "checkmate", resigned: false });
      else if (g.isStalemate()) setEnd({ outcome: "draw", reason: "stalemate", resigned: false });
      else if (g.isInsufficientMaterial()) setEnd({ outcome: "draw", reason: "insufficient material", resigned: false });
      else if (g.isThreefoldRepetition()) setEnd({ outcome: "draw", reason: "threefold repetition", resigned: false });
      else if (g.isDrawByFiftyMoves()) setEnd({ outcome: "draw", reason: "fifty-move rule", resigned: false });
      else if (g.isDraw()) setEnd({ outcome: "draw", reason: "draw", resigned: false });
      else return false;
      return true;
    },
    [color],
  );

  const turn = fen.split(" ")[1] as Color;

  // computer's turn
  useEffect(() => {
    if (end || turn !== cColor) return;
    let cancelled = false;
    setThinking(true);
    const t0 = Date.now();
    requestMove(game.current.fen(), level).then(async (m) => {
      await new Promise((r) => setTimeout(r, Math.max(0, 450 - (Date.now() - t0))));
      if (cancelled || !m) return;
      game.current.move(m);
      sync();
      setThinking(false);
      checkEnd(cColor);
    });
    return () => {
      cancelled = true;
    };
  }, [turn, end, cColor, level, sync, checkEnd]);

  function onMove(m: BoardMove) {
    if (end || turn !== color) return;
    try {
      game.current.move(m);
    } catch {
      return;
    }
    sync();
    checkEnd(color);
  }

  const save = useCallback(
    async (e: End) => {
      setSaveErr(null);
      try {
        const r = await api<{ xp: number }>("/api/matches/solo", "POST", {
          level,
          color,
          result: e.outcome,
          moves: game.current.history(),
          resigned: e.resigned,
        });
        setSaved({ xp: r.xp });
        router.refresh();
      } catch (x) {
        setSaveErr((x as Error).message);
      }
    },
    [level, color, router],
  );

  const savedOnce = useRef(false);
  useEffect(() => {
    if (end && mode === "computer" && !savedOnce.current && game.current.history().length >= 2) {
      savedOnce.current = true;
      save(end);
    }
  }, [end, mode, save]);

  function undo() {
    if (thinking || end) return;
    const g = game.current;
    g.undo();
    if (g.turn() !== color) g.undo();
    sync();
  }

  function giveHint() {
    if (thinking || end || turn !== color) return;
    requestMove(game.current.fen(), "medium").then((m) => m && setHint({ from: m.from, to: m.to }));
  }

  function resign() {
    const e: End = { outcome: "loss", reason: "resignation", resigned: true };
    setEnd(e);
  }

  const cap = useMemo(() => capturedPieces(fen), [fen]);
  const inCheck = new Chess(fen).inCheck();
  const lvlLabel = level.charAt(0).toUpperCase() + level.slice(1);

  return (
    <GameShell title={`Chess · ${mode === "practice" ? "Practice" : "vs Computer"}`} backHref="/play/chess" online>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,620px)_1fr]">
        <div className="space-y-2">
          <PlayerBar name={`Computer (${lvlLabel})`} computer captured={cColor === "w" ? cap.byWhite : cap.byBlack} capturedColor={color} advantage={cColor === "w" ? cap.advantage : -cap.advantage} active={!end && turn === cColor} />
          <ChessBoard fen={fen} orientation={color} lastMove={last} myColor={color} disabled={!!end || turn !== color} onMove={onMove} hint={hint} />
          <PlayerBar name={`${meName} (you)`} avatar={meAvatar} sub={`♞ ${meRating}`} captured={color === "w" ? cap.byWhite : cap.byBlack} capturedColor={cColor} advantage={color === "w" ? cap.advantage : -cap.advantage} active={!end && turn === color} />
          {!end && (
            <p className={`text-center text-sm font-black uppercase tracking-widest ${turn === color ? "text-lime" : "text-muted"}`}>
              {turn === color ? (inCheck ? "Check! Your move" : "Your move") : thinking ? "Computer is thinking…" : "Computer to move"}
            </p>
          )}
        </div>
        <div className="space-y-3">
          {end && (
            <ResultCard outcome={end.outcome} reason={end.reason} ratingChange={null} xp={mode === "practice" ? 0 : (saved?.xp ?? null)}>
              {mode === "computer" && !saved && !saveErr && <p className="text-sm text-muted">Saving result…</p>}
              {saveErr && (
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-ember">{saveErr}</p>
                  <button className="btn btn-ghost btn-sm" onClick={() => save(end)}>
                    Retry saving
                  </button>
                </div>
              )}
              {mode === "practice" && <p className="text-sm text-muted">Practice games don’t earn XP or change ratings.</p>}
              <div className="grid gap-2">
                <button className="btn btn-primary" onClick={() => router.replace(`/solo/chess?mode=${mode}&level=${level}&color=${color === "w" ? "b" : "w"}&n=${Date.now()}`)}>
                  Play again
                </button>
                <button className="btn btn-ghost" onClick={() => router.push("/play/chess")}>
                  Back to lobby
                </button>
              </div>
            </ResultCard>
          )}
          {!end && (
            <div className="card space-y-2">
              {mode === "practice" && (
                <div className="grid grid-cols-2 gap-2">
                  <button className="btn btn-ghost" onClick={undo} disabled={moves.length === 0 || thinking}>
                    ↶ Undo
                  </button>
                  <button className="btn btn-ghost" onClick={giveHint} disabled={thinking || turn !== color}>
                    💡 Hint
                  </button>
                </div>
              )}
              {confirmResign ? (
                <button className="btn btn-danger w-full" onClick={resign}>
                  Confirm resign
                </button>
              ) : (
                <button className="btn btn-danger w-full" onClick={() => setConfirmResign(true)}>
                  Resign
                </button>
              )}
              <p className="text-center text-xs text-muted">{mode === "practice" ? "Practice — no XP, no rating change." : "Earns XP. Computer games never change your rating."}</p>
            </div>
          )}
          <MoveList moves={moves} />
        </div>
      </div>
    </GameShell>
  );
}
