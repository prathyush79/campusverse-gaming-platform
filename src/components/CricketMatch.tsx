"use client";

import { useState } from "react";
import { Avatar, ComputerAvatar } from "@/components/Avatar";
import { RematchButton } from "@/components/ChessMatch";
import { ResultCard } from "@/components/GameBits";
import { batterOf, maxBalls, other, type CricketState, type Slot } from "@/lib/cricket/engine";
import type { MatchView } from "@/lib/client/types";

type PublicState = Omit<CricketState, "picks"> & { picks: Record<Slot, boolean>; myPick: number | null };

const overStr = (b: number) => `${Math.floor(b / 6)}.${b % 6}`;

export function CricketMatch({
  view,
  send,
  err,
  onRematch,
  onExit,
}: {
  view: MatchView;
  send: (a: Record<string, unknown>) => Promise<unknown>;
  err: string | null;
  onRematch: () => void;
  onExit: () => void;
}) {
  const st = view.state as PublicState;
  const me = view.yourSeat;
  const opp = other(me);
  const active = view.status === "active";
  const batter = batterOf(st as unknown as CricketState);
  const iBat = batter === me;
  const [busy, setBusy] = useState(false);
  const [confirmQuit, setConfirmQuit] = useState(false);

  const name = (s: Slot) => (view.players[s] ? view.players[s]!.displayName + (s === me ? " (you)" : "") : `Computer (${view.computerLevel})`);
  const innLog = st.log.filter((b) => b.inn === st.innings);
  const last = st.log[st.log.length - 1];
  const total = maxBalls(st as unknown as CricketState);
  const outcome = view.result === "draw" ? "draw" : view.result === me ? "win" : "loss";
  const firstInnScore = st.innings === 2 || view.status === "finished" ? st.scores[st.firstBatter] : null;
  const myPick = st.myPick;
  const waitingOpp = active && myPick !== null && !st.picks[opp];

  async function pick(n: number) {
    if (busy || myPick !== null || !active) return;
    setBusy(true);
    try {
      await send({ type: "pick", n });
    } catch {
      /* surfaced via err */
    } finally {
      setBusy(false);
    }
  }

  const Card = ({ s }: { s: Slot }) => {
    const p = view.players[s];
    const batting = active && batter === s;
    return (
      <div className={`flex-1 rounded-2xl border p-3 transition ${batting ? "border-lime/60 bg-forest" : "border-line bg-panel"}`}>
        <div className="flex items-center gap-2">
          {p ? <Avatar id={p.avatar} size={34} /> : <ComputerAvatar size={34} />}
          <p className="truncate text-sm font-extrabold">{name(s)}</p>
        </div>
        <p className="h-display mt-2 text-5xl tabular-nums">{st.scores[s]}</p>
        <p className="mt-1 text-xs font-black uppercase tracking-widest text-muted">{batting ? <span className="text-lime">🏏 Batting</span> : active ? "⚾ Bowling" : s === st.firstBatter ? "1st innings" : "2nd innings"}</p>
      </div>
    );
  };

  return (
    <div className="cricket-match-layout mx-auto max-w-xl space-y-4">
      <div className="flex gap-3">
        <Card s="p1" />
        <Card s="p2" />
      </div>

      <div className="cricket-score-strip card flex items-center justify-between !py-3 text-sm font-bold">
        <span>
          Innings {st.innings} · Over {overStr(st.balls)}/{st.overs}
        </span>
        {st.innings === 2 && st.target !== null && active && (
          <span className="text-ember">
            Need {Math.max(0, st.target - st.scores[batter])} from {total - st.balls} ball{total - st.balls === 1 ? "" : "s"}
          </span>
        )}
        {st.innings === 1 && <span className="text-muted">{st.overs * 6 - st.balls} balls left</span>}
      </div>

      {st.innings === 2 && firstInnScore !== null && st.balls === 0 && active && (
        <div className="pop rounded-2xl border border-violet/50 bg-violet/10 p-3 text-center font-bold text-violet">
          Innings break — {name(st.firstBatter)} scored {firstInnScore}. Target: {st.target}.
        </div>
      )}

      {/* last delivery */}
      <div className="cricket-last-ball card min-h-32 text-center">
        {last ? (
          <div key={st.log.length} className="pop">
            <p className="label">Last ball · Innings {last.inn}</p>
            <div className="flex items-center justify-center gap-4">
              <div>
                <p className="text-xs font-bold text-muted">Bat</p>
                <p className="h-display text-4xl">{last.bat}</p>
              </div>
              <span className="text-2xl text-muted">vs</span>
              <div>
                <p className="text-xs font-bold text-muted">Bowl</p>
                <p className="h-display text-4xl">{last.bowl}</p>
              </div>
            </div>
            <p className={`h-display mt-2 text-2xl ${last.out ? "text-danger" : "text-lime"}`}>{last.out ? "OUT!" : `${last.runs} RUN${last.runs === 1 ? "" : "S"}`}</p>
          </div>
        ) : (
          <div className="grid h-full place-items-center py-4 text-muted">
            <p>{active ? "First ball is about to be bowled." : ""}</p>
          </div>
        )}
      </div>

      {active ? (
        <div className="space-y-3">
          <p className="text-center font-bold">
            {myPick !== null ? (
              <span className="text-lime">Locked in {myPick}. {waitingOpp ? "Waiting for opponent…" : ""}</span>
            ) : iBat ? (
              <>🏏 You’re <span className="text-lime">batting</span> — pick the runs you want. Match the bowler and you’re out.</>
            ) : (
              <>⚾ You’re <span className="text-violet">bowling</span> — guess their number to take the wicket.</>
            )}
          </p>
          <div className="cricket-pick-grid grid grid-cols-3 gap-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <button
                key={n}
                disabled={busy || myPick !== null}
                onClick={() => pick(n)}
                className={`h-display aspect-[4/3] rounded-2xl border-2 text-5xl transition active:scale-95 ${myPick === n ? "border-lime bg-lime text-black" : iBat ? "border-line bg-panel hover:border-lime" : "border-line bg-panel hover:border-violet"} disabled:opacity-40`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      ) : view.status === "finished" ? (
        <ResultCard outcome={outcome} tie={view.result === "draw"} reason={view.endReason} ratingChange={view.ratingChange[me]} xp={view.xp[me]}>
          <p className="font-bold text-white/80">
            {name("p1")} {st.scores.p1} — {st.scores.p2} {name("p2")}
          </p>
          <div className="grid gap-2">
            {(view.mode !== "computer" && view.mode !== "practice") || view.rematch ? <RematchButton view={view} onRematch={onRematch} /> : <button className="btn btn-primary" onClick={onRematch}>Play again</button>}
            <button className="btn btn-ghost" onClick={onExit}>
              Back to lobby
            </button>
          </div>
        </ResultCard>
      ) : null}

      {err && <p className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-2 text-sm font-semibold text-red-300">{err}</p>}

      <div className="card">
        <p className="label">This innings</p>
        {innLog.length === 0 ? (
          <p className="text-sm text-muted">No deliveries yet.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {innLog.map((b) => (
              <span key={b.n} className={`grid h-9 w-9 place-items-center rounded-full text-sm font-black ${b.out ? "bg-danger/20 text-danger" : b.runs >= 4 ? "bg-lime text-black" : "bg-panel-2"}`}>
                {b.out ? "W" : b.runs}
              </span>
            ))}
          </div>
        )}
      </div>

      {active && (
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-muted">
            {view.ranked ? "Ranked match" : view.mode === "practice" ? "Practice — no XP" : "Unranked"} · {st.overs} over{st.overs === 1 ? "" : "s"} · classic one-wicket format
          </p>
          {confirmQuit ? (
            <button className="btn btn-danger btn-sm" onClick={() => send({ type: "resign" }).catch(() => {})}>
              Confirm forfeit
            </button>
          ) : (
            <button className="btn btn-danger btn-sm" onClick={() => setConfirmQuit(true)}>
              Forfeit
            </button>
          )}
        </div>
      )}
    </div>
  );
}
