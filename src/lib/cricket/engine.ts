/**
 * Hand Cricket rules engine. Pure functions only — no I/O — so the server is
 * the single authority and alternative formats can be added later by changing
 * `wickets` (outs allowed per innings; the classic format uses 1).
 */

export type Slot = "p1" | "p2";

export interface BallLog {
  inn: 1 | 2;
  n: number; // delivery number within the innings
  bat: number;
  bowl: number;
  runs: number;
  out: boolean;
}

export interface CricketState {
  overs: number;
  wickets: number; // outs allowed per innings
  firstBatter: Slot;
  innings: 1 | 2;
  scores: Record<Slot, number>;
  outs: number; // outs in the current innings
  balls: number; // valid deliveries in the current innings
  target: number | null; // runs needed to win in innings 2
  picks: Partial<Record<Slot, number>>;
  log: BallLog[];
}

export const other = (s: Slot): Slot => (s === "p1" ? "p2" : "p1");

export function initCricket(overs: number, firstBatter: Slot, wickets = 1): CricketState {
  return {
    overs,
    wickets,
    firstBatter,
    innings: 1,
    scores: { p1: 0, p2: 0 },
    outs: 0,
    balls: 0,
    target: null,
    picks: {},
    log: [],
  };
}

export const batterOf = (s: CricketState): Slot => (s.innings === 1 ? s.firstBatter : other(s.firstBatter));
export const bowlerOf = (s: CricketState): Slot => other(batterOf(s));
export const maxBalls = (s: CricketState) => s.overs * 6;

export function validPick(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 6;
}

export interface Resolution {
  state: CricketState;
  resolved: BallLog | null;
  inningsEnded: boolean;
  result: Slot | "draw" | null; // set when the match is over
}

/** Resolve a delivery if both players have locked in a number. */
export function resolveIfReady(input: CricketState): Resolution {
  const s: CricketState = { ...input, scores: { ...input.scores }, picks: { ...input.picks }, log: [...input.log] };
  if (s.picks.p1 === undefined || s.picks.p2 === undefined) {
    return { state: s, resolved: null, inningsEnded: false, result: null };
  }
  const batter = batterOf(s);
  const bat = s.picks[batter]!;
  const bowl = s.picks[other(batter)]!;
  const out = bat === bowl;
  const runs = out ? 0 : bat;
  s.balls += 1;
  s.scores[batter] += runs;
  if (out) s.outs += 1;
  const entry: BallLog = { inn: s.innings, n: s.balls, bat, bowl, runs, out };
  s.log.push(entry);
  s.picks = {};

  const chased = s.innings === 2 && s.target !== null && s.scores[batter] >= s.target;
  const inningsEnded = s.outs >= s.wickets || s.balls >= maxBalls(s) || chased;
  let result: Resolution["result"] = null;

  if (inningsEnded) {
    if (s.innings === 1) {
      s.innings = 2;
      s.balls = 0;
      s.outs = 0;
      s.target = s.scores[batter] + 1;
    } else {
      const a = s.scores.p1;
      const b = s.scores.p2;
      result = a === b ? "draw" : a > b ? "p1" : "p2";
    }
  }
  return { state: s, resolved: entry, inningsEnded, result };
}

/* --------------------------- Computer opponent -------------------------- */

function pickWeighted(weights: number[]): number {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return i + 1;
  }
  return 6;
}

/**
 * The computer reads the human's habits: as bowler it tries to match the
 * number the human bats most often; as batter it avoids the number the human
 * bowls most often. Harder levels lean on that more.
 */
export function computerPick(state: CricketState, computer: Slot, level: string): number {
  const human = other(computer);
  const role = batterOf(state) === computer ? "bat" : "bowl";
  const strength = ({ beginner: 0, easy: 0.25, medium: 0.5, hard: 0.75 } as Record<string, number>)[level] ?? 0;

  // human's tendencies in each role (current + earlier innings)
  const freq = (humanRole: "bat" | "bowl") => {
    const f = [1, 1, 1, 1, 1, 1];
    state.log.forEach((b) => {
      const humanBatted = (b.inn === 1 ? state.firstBatter : other(state.firstBatter)) === human;
      if (humanRole === "bat" && humanBatted) f[b.bat - 1] += 1;
      if (humanRole === "bowl" && !humanBatted) f[b.bowl - 1] += 1;
    });
    return f;
  };

  if (role === "bowl") {
    // human batting: mirror their favourite number
    const f = freq("bat");
    if (Math.random() < strength) return pickWeighted(f.map((x) => x * x));
    return 1 + Math.floor(Math.random() * 6);
  }
  // computer batting: avoid what the human bowls most; chase aggressively when behind
  const f = freq("bowl");
  const needsBig = state.innings === 2 && state.target !== null && state.target - state.scores[computer] > (maxBalls(state) - state.balls) * 2.5;
  const w = f.map((x, i) => {
    let v = Math.random() < strength ? 1 / (x * x) : 1;
    if (needsBig && i >= 3) v *= 2;
    return v;
  });
  return pickWeighted(w);
}
