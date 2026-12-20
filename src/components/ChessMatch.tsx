"use client";

import { useMemo, useState } from "react";
import { Chess } from "chess.js";
import { ChessBoard, type BoardMove } from "@/components/ChessBoard";
import { MoveList, PlayerBar, ResultCard, useNow } from "@/components/GameBits";
import { capturedPieces, type ChessState, type Color } from "@/lib/chess/shared";
import type { MatchView } from "@/lib/client/types";

export function ChessMatch({
  view,
  offset,
  send,
  err,
  onRematch,
  onExit,
}: {
  view: MatchView;
  offset: number;
  send: (a: Record<string, unknown>) => Promise<unknown>;
  err: string | null;
  onRematch: () => void;
  onExit: () => void;
}) {
  const st = view.state as ChessState;
  const meSeat = view.yourSeat;
  const oppSeat = meSeat === "p1" ? "p2" : "p1";
  const me = view.players[meSeat]!;
  const opp = view.players[oppSeat];
  const myColor: Color = st.whiteId === me.id ? "w" : "b";
  const oppColor: Color = myColor === "w" ? "b" : "w";
  const active = view.status === "active";

  const [local, setLocal] = useState<{ fen: string; lastMove: { from: string; to: string }; base: number } | null>(null);
  const useLocal = local && local.base === view.version;
  const fen = useLocal ? local!.fen : st.fen;
  const lastMove = useLocal ? local!.lastMove : st.lastMove;
  const turn = fen.split(" ")[1] as Color;

  const now = useNow(active && !!st.turnStartedAt);
  const hasClock = typeof st.whiteMs === "number";
  const remaining = (c: Color) => {
    const base = c === "w" ? st.whiteMs : st.blackMs;
    if (!active || !st.turnStartedAt || turn !== c || useLocal) return base;
    return base - (now + offset - st.turnStartedAt);
  };
  // when the server confirms our move, the opponent's clock runs; during optimistic display freeze ours
  const cap = useMemo(() => capturedPieces(fen), [fen]);
  const moves = st.moves ?? [];
  const myTurn = active && turn === myColor;
  const outcome = view.result === "draw" ? "draw" : view.result === meSeat ? "win" : "loss";
  const [confirmResign, setConfirmResign] = useState(false);

  function onMove(m: BoardMove) {
    const c = new Chess(fen);
    try {
      const mv = c.move(m);
      setLocal({ fen: c.fen(), lastMove: { from: mv.from, to: mv.to }, base: view.version });
    } catch {
      return;
    }
    send({ type: "move", ...m, expectedVersion: view.version }).catch(() => setLocal(null));
  }

  const oppName = opp ? opp.displayName : `Computer (${view.computerLevel})`;
  const oppOffered = active && st.drawOffer === oppColor;
  const iOffered = active && st.drawOffer === myColor;

  const oppBar = (
    <PlayerBar
      name={oppName}
      sub={opp ? `♞ ${opp.rating}` : undefined}
      avatar={opp?.avatar}
      computer={!opp}
      captured={oppColor === "w" ? cap.byWhite : cap.byBlack}
      capturedColor={myColor}
      advantage={oppColor === "w" ? cap.advantage : -cap.advantage}
      clock={hasClock ? remaining(oppColor) : null}
      active={active && turn === oppColor}
    />
  );
  const meBar = (
    <PlayerBar
      name={`${me.displayName} (you)`}
      sub={`♞ ${me.rating}`}
      avatar={me.avatar}
      captured={myColor === "w" ? cap.byWhite : cap.byBlack}
      capturedColor={oppColor}
      advantage={myColor === "w" ? cap.advantage : -cap.advantage}
      clock={hasClock ? remaining(myColor) : null}
      active={active && turn === myColor}
    />
  );

  return (
    <div className="chess-match-layout grid gap-4 lg:grid-cols-[minmax(0,620px)_1fr]">
      <div className="chess-board-column space-y-2">
        {oppBar}
        <ChessBoard fen={fen} orientation={myColor} lastMove={lastMove} myColor={myColor} disabled={!myTurn} onMove={onMove} />
        {meBar}
        {active && (
          <p className={`text-center text-sm font-black uppercase tracking-widest ${myTurn ? "text-lime" : "text-muted"}`}>{myTurn ? "Your move" : "Opponent is thinking…"}</p>
        )}
      </div>

      <div className="chess-controls-column space-y-3">
        {err && <p className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-2 text-sm font-semibold text-red-300">{err}</p>}
        {!active && view.status === "finished" && (
          <ResultCard outcome={outcome} reason={view.endReason} ratingChange={view.ratingChange[meSeat]} xp={view.xp[meSeat]}>
            <div className="grid gap-2">
              {view.mode !== "computer" || view.rematch ? (
                <RematchButton view={view} onRematch={onRematch} />
              ) : null}
              <button className="btn btn-ghost" onClick={onExit}>
                Back to lobby
              </button>
            </div>
          </ResultCard>
        )}
        {active && (
          <div className="card space-y-2">
            {oppOffered && (
              <div className="rounded-xl border border-ember/50 bg-ember/10 p-3">
                <p className="mb-2 font-bold text-ember">Your opponent offers a draw.</p>
                <div className="flex gap-2">
                  <button className="btn btn-primary btn-sm flex-1" onClick={() => send({ type: "acceptDraw" }).catch(() => {})}>
                    Accept
                  </button>
                  <button className="btn btn-ghost btn-sm flex-1" onClick={() => send({ type: "declineDraw" }).catch(() => {})}>
                    Decline
                  </button>
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button className="btn btn-ghost" disabled={iOffered || !!oppOffered || moves.length < 2} onClick={() => send({ type: "offerDraw" }).catch(() => {})}>
                {iOffered ? "Draw offered" : "Offer draw"}
              </button>
              {confirmResign ? (
                <button className="btn btn-danger" onClick={() => send({ type: "resign" }).catch(() => {})}>
                  Confirm resign
                </button>
              ) : (
                <button className="btn btn-danger" onClick={() => setConfirmResign(true)}>
                  Resign
                </button>
              )}
            </div>
            <p className="text-center text-xs text-muted">
              {view.ranked ? "Ranked match" : "Friendly match — no rating change"} · {String(view.config.time)}
            </p>
          </div>
        )}
        <MoveList moves={moves} />
      </div>
    </div>
  );
}

export function RematchButton({ view, onRematch }: { view: MatchView; onRematch: () => void }) {
  const r = view.rematch;
  if (r && r.status === "pending" && r.fromMe) return <button className="btn btn-ghost" disabled>Rematch offered…</button>;
  if (r && r.status === "pending" && !r.fromMe) return <button className="btn btn-primary" onClick={onRematch}>Accept rematch</button>;
  if (r && r.status === "declined") return <button className="btn btn-ghost" disabled>Rematch declined</button>;
  return (
    <button className="btn btn-primary" onClick={onRematch}>
      Rematch
    </button>
  );
}
