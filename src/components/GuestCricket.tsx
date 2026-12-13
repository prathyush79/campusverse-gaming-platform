"use client";

import { useState } from "react";
import { computerPick, initCricket, resolveIfReady, batterOf, maxBalls, type CricketState } from "@/lib/cricket/engine";
import { CRICKET_OVERS } from "@/lib/constants";

export function GuestCricket() {
  const [overs, setOvers] = useState(2);
  const [state, setState] = useState<CricketState>(() => initCricket(2, "p1"));
  const [result, setResult] = useState<string | null>(null);
  const [level, setLevel] = useState("medium");
  const name = batterOf(state) === "p1" ? "You" : "Computer";
  const last = state.log[state.log.length - 1];
  const reset = () => { setState(initCricket(overs, "p1")); setResult(null); };

  const pick = (n: number) => {
    if (result || state.picks.p1 !== undefined) return;
    const next = { ...state, picks: { ...state.picks, p1: n } };
    const computer = computerPick(next, "p2", level);
    const resolved = resolveIfReady({ ...next, picks: { ...next.picks, p2: computer } });
    setState(resolved.state);
    if (resolved.result) setResult(resolved.result === "p1" ? "You win" : resolved.result === "p2" ? "Computer wins" : "Draw");
  };

  const chooseOvers = (value: number) => {
    if (state.log.length > 0) return;
    setOvers(value);
    setState(initCricket(value, "p1"));
    setResult(null);
  };
  const target = state.target ? `Target ${state.target}` : `Innings ${state.innings}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="eyebrow">GUEST PRACTICE</p><p className="mt-1 text-sm text-muted">No account needed. Practice is not saved to your profile.</p></div>
        <label className="flex items-center gap-2 text-sm font-bold">
          <span className="sr-only">Computer difficulty</span>
          <select className="input !min-h-10 !w-auto !py-1 text-sm" value={level} onChange={(e) => setLevel(e.target.value)} disabled={state.log.length > 0} aria-label="Computer difficulty">
            <option value="beginner">Beginner</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
          </select>
        </label>
      </div>
      <div>
        <p className="label">Overs</p>
        <div className="seg" role="group" aria-label="Choose overs">
          {CRICKET_OVERS.map((value) => <button type="button" key={value} data-on={overs === value} aria-pressed={overs === value} disabled={state.log.length > 0} onClick={() => chooseOvers(value)}>{value}</button>)}
        </div>
      </div>
      <div className="glass-panel flex items-center justify-between">
        <div><p className="eyebrow">SCOREBOARD</p><p className="mt-1 text-3xl font-black tabular-nums">{state.scores.p1} — {state.scores.p2}</p></div>
        <div className="text-right"><p className="font-black text-lime">{target}</p><p className="text-xs text-muted">{state.balls}/{maxBalls(state)} balls · {overs} over{overs === 1 ? "" : "s"}</p></div>
      </div>
      <div className="glass-panel">
        <div className="mb-4 flex items-center justify-between"><p className="font-black">{result ?? `${name} batting`}</p><span className="chip">PRACTICE</span></div>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">{[1, 2, 3, 4, 5, 6].map((n) => <button type="button" key={n} className="btn btn-ghost min-h-16 text-2xl" onClick={() => pick(n)} disabled={!!result}>{n}</button>)}</div>
        {last && <p className="mt-4 text-center text-sm text-muted">Last ball: you {last.bat}, computer {last.bowl} · {last.out ? "OUT" : `${last.runs} runs`}</p>}
        {result && <button type="button" className="btn btn-primary mt-4 w-full" onClick={reset}>Play again</button>}
      </div>
    </div>
  );
}
