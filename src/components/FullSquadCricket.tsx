"use client";

import { useState } from "react";
import { ResultCard } from "@/components/GameBits";
import { other, type Slot } from "@/lib/cricket/engine";
import { squadBatterOf, squadCurrentBatter, squadCurrentBowler, squadMaxBalls, type SquadCricketState } from "@/lib/cricket/squad-engine";
import type { MatchView } from "@/lib/client/types";

type PublicState = Omit<SquadCricketState, "picks"> & { picks: Record<Slot, boolean>; myPick: number | null };
const overText = (balls: number) => `${Math.floor(balls / 6)}.${balls % 6}`;

export function FullSquadCricket({ view, send, err, onExit }: {
  view: MatchView;
  send: (a: Record<string, unknown>) => Promise<unknown>;
  err: string | null;
  onExit: () => void;
}) {
  const st = view.state as PublicState;
  const me = view.yourSeat;
  const active = view.status === "active";
  const batter = squadBatterOf(st as unknown as SquadCricketState);
  const battingPlayer = squadCurrentBatter(st as unknown as SquadCricketState);
  const bowlingPlayer = squadCurrentBowler(st as unknown as SquadCricketState);
  const [busy, setBusy] = useState(false);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const waiting = st.myPick !== null && !st.picks[other(me)];
  const firstScore = st.innings === 2 || !active ? st.scores[st.firstBatter] : null;
  const inningsLog = st.log.filter((ball) => ball.innings === st.innings);
  const last = st.log[st.log.length - 1];
  const outcome = view.result === "draw" ? "draw" : view.result === me ? "win" : "loss";

  async function pick(n: number) {
    if (busy || st.myPick !== null || !active) return;
    setBusy(true);
    try { await send({ type: "pick", n }); } catch { /* surfaced above */ } finally { setBusy(false); }
  }

  return <div className="mx-auto max-w-2xl space-y-4">
    <div className="grid grid-cols-2 gap-3">
      {(["p1", "p2"] as Slot[]).map((slot) => <div key={slot} className={`rounded-2xl border p-3 ${batter === slot && active ? "border-lime/60 bg-forest" : "border-line bg-panel"}`}>
        <p className="truncate text-xs font-black uppercase tracking-wider text-muted">{st.teams[slot].name}{slot === me ? " · YOU" : ""}</p>
        <p className="h-display mt-1 text-4xl tabular-nums">{st.scores[slot]}<span className="ml-1 text-base text-muted">/{slot === batter ? st.wickets : "—"}</span></p>
        <p className="mt-1 text-xs font-bold text-muted">{batter === slot && active ? "🏏 BATTING" : "BOWLING"}</p>
      </div>)}
    </div>

    <div className="card flex flex-wrap items-center justify-between gap-2 !py-3 text-sm font-bold">
      <span>INNINGS {st.innings} · OVER {overText(st.balls)}/{st.overs}</span>
      {st.innings === 2 && st.target !== null ? <span className="text-ember">Need {Math.max(0, st.target - st.scores[batter])} runs</span> : <span className="text-muted">{squadMaxBalls(st as unknown as SquadCricketState) - st.balls} balls left</span>}
    </div>

    {st.innings === 2 && st.balls === 0 && active && firstScore !== null && <div className="rounded-2xl border border-violet/40 bg-violet/10 p-3 text-center text-sm font-bold">Innings break · Target {st.target}</div>}

    <div className="card-spotlight space-y-3 text-center">
      <p className="eyebrow">AT THE CREASE</p>
      <div className="grid grid-cols-2 gap-3 text-left">
        <div className="rounded-xl bg-black/20 p-3"><p className="text-[10px] font-black uppercase tracking-widest text-muted">Current batter</p><p className="mt-1 font-black">{battingPlayer?.name ?? "Innings complete"}</p><p className="text-xs text-muted">{battingPlayer?.role}</p></div>
        <div className="rounded-xl bg-black/20 p-3"><p className="text-[10px] font-black uppercase tracking-widest text-muted">Current bowler</p><p className="mt-1 font-black">{bowlingPlayer?.name ?? "—"}</p><p className="text-xs text-muted">{bowlingPlayer?.role}</p></div>
      </div>
      {last && <div className="pop rounded-xl border border-white/10 bg-black/20 p-3"><p className="text-xs text-muted">LAST BALL</p><p className={`h-display mt-1 text-3xl ${last.wicket ? "text-danger" : "text-lime"}`}>{last.wicket ? "WICKET!" : `+${last.runs} RUNS`}</p><p className="mt-1 text-xs text-muted">{last.bat} vs {last.bowl}</p></div>}
      {active && <div className="space-y-3">
        <p className="text-sm font-bold">{st.myPick !== null ? <span className="text-lime">Locked in {st.myPick}. {waiting ? "Waiting for the other manager…" : "Ball resolving…"}</span> : batter === me ? "Your batter is on strike — choose 1 to 6." : "Your bowler is up — choose a number to try for a wicket."}</p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">{[1,2,3,4,5,6].map((n)=><button key={n} disabled={busy || st.myPick !== null} onClick={()=>pick(n)} className="h-display aspect-square rounded-2xl border-2 border-line bg-panel text-4xl transition hover:border-lime active:scale-95 disabled:opacity-40">{n}</button>)}</div>
      </div>}
    </div>

    <div className="card space-y-3">
      <div className="flex items-center justify-between"><h3 className="font-black">Your XI</h3><span className="chip">{st.teams[me].players.length} PLAYERS</span></div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{st.teams[me].players.map((player,index)=><div key={player.id} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${batter === me && index === st.batterIndex && active ? "border border-lime/40 bg-lime/10" : "bg-panel-2"}`}><span className="grid h-7 w-7 place-items-center rounded-lg bg-white/5 text-xs font-black text-muted">{index+1}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{player.name}</p><p className="text-[10px] uppercase tracking-wider text-muted">{player.role}</p></div>{batter === me && index === st.batterIndex && active && <span className="text-xs font-black text-lime">STRIKER</span>}</div>)}</div>
    </div>

    <div className="card space-y-3">
      <div className="flex items-center justify-between"><h3 className="font-black">Opponent XI</h3><span className="chip">{st.teams[other(me)].players.length} PLAYERS</span></div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{st.teams[other(me)].players.map((player,index)=><div key={player.id} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${batter === other(me) && index === st.batterIndex && active ? "border border-lime/40 bg-lime/10" : "bg-panel-2"}`}><span className="grid h-7 w-7 place-items-center rounded-lg bg-white/5 text-xs font-black text-muted">{index+1}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{player.name}</p><p className="text-[10px] uppercase tracking-wider text-muted">{player.role}</p></div>{batter === other(me) && index === st.batterIndex && active && <span className="text-xs font-black text-lime">STRIKER</span>}</div>)}</div>
    </div>

    <div className="card"><p className="label">THIS INNINGS</p>{inningsLog.length ? <div className="mt-2 flex flex-wrap gap-1.5">{inningsLog.map((ball)=><span key={ball.ball} className={`grid h-9 w-9 place-items-center rounded-full text-sm font-black ${ball.wicket ? "bg-danger/20 text-danger" : ball.runs >= 4 ? "bg-lime text-black" : "bg-panel-2"}`}>{ball.wicket ? "W" : ball.runs}</span>)}</div> : <p className="mt-2 text-sm text-muted">No deliveries yet.</p>}</div>

    {view.status === "finished" && <ResultCard outcome={outcome} tie={view.result === "draw"} reason={view.endReason} ratingChange={view.ratingChange[me]} xp={view.xp[me]}><p className="font-bold text-white/80">{st.teams.p1.name} {st.scores.p1} — {st.scores.p2} {st.teams.p2.name}</p><button className="btn btn-primary w-full" onClick={onExit}>Back to cricket</button></ResultCard>}
    {err && <p className="notice notice-danger">{err}</p>}
    {active && <div className="flex items-center justify-between gap-3"><p className="text-xs text-muted">FULL SQUAD · {st.overs} OVERS · 11 WICKETS</p>{confirmQuit ? <button className="btn btn-danger btn-sm" onClick={()=>send({type:"resign"}).catch(()=>{})}>Confirm forfeit</button> : <button className="btn btn-danger btn-sm" onClick={()=>setConfirmQuit(true)}>Forfeit</button>}</div>}
  </div>;
}
