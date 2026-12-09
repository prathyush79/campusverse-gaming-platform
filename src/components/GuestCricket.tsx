"use client";
import { useState } from "react";
import { computerPick, initCricket, resolveIfReady, batterOf, maxBalls, type CricketState } from "@/lib/cricket/engine";

export function GuestCricket() {
  const [state, setState] = useState<CricketState>(() => initCricket(2, "p1"));
  const [result, setResult] = useState<string | null>(null);
  const [level, setLevel] = useState("medium");
  const name = batterOf(state) === "p1" ? "You" : "Computer";
  const last = state.log[state.log.length - 1];
  const reset = () => { setState(initCricket(2, "p1")); setResult(null); };
  const pick = (n: number) => {
    if (result || state.picks.p1 !== undefined) return;
    const next = { ...state, picks: { ...state.picks, p1: n } };
    const computer = computerPick(next, "p2", level);
    const resolved = resolveIfReady({ ...next, picks: { ...next.picks, p2: computer } });
    setState(resolved.state);
    if (resolved.result) setResult(resolved.result === "p1" ? "You win" : resolved.result === "p2" ? "Computer wins" : "Draw");
  };
  const target = state.target ? `Target ${state.target}` : `Innings ${state.innings}`;
  return <div className="mx-auto max-w-xl space-y-5 rise"><div className="glass-hero"><p className="eyebrow">GUEST PRACTICE</p><h1 className="h-display mt-2 text-5xl">HAND CRICKET</h1><p className="mt-3 text-white/70">Pick a number from 1–6. Match the bowler and you’re out.</p></div><div className="glass-panel flex items-center justify-between"><div><p className="eyebrow">SCOREBOARD</p><p className="mt-1 text-3xl font-black">{state.scores.p1} — {state.scores.p2}</p></div><div className="text-right"><p className="font-black text-lime">{target}</p><p className="text-xs text-muted">{state.balls}/{maxBalls(state)} balls</p></div></div><div className="glass-panel"><div className="mb-4 flex items-center justify-between"><p className="font-black">{result ?? `${name} batting`}</p><select className="input !min-h-9 !w-auto !py-1 text-sm" value={level} onChange={e => setLevel(e.target.value)} disabled={state.log.length > 0}><option value="beginner">Beginner</option><option value="medium">Medium</option><option value="hard">Hard</option></select></div><div className="grid grid-cols-3 gap-3 sm:grid-cols-6">{[1,2,3,4,5,6].map(n => <button key={n} className="btn btn-ghost h-16 text-2xl" onClick={() => pick(n)} disabled={!!result}>{n}</button>)}</div>{last && <p className="mt-4 text-center text-sm text-muted">Last ball: you {last.bat}, computer {last.bowl} · {last.out ? "OUT" : `${last.runs} runs`}</p>}{result && <button className="btn btn-primary mt-4 w-full" onClick={reset}>Play again</button>}</div><p className="text-center text-sm text-muted">Guest matches are practice only. Create an account to save history and compete in rankings.</p></div>;
}
