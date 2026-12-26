import type { Slot } from "@/lib/cricket/engine";
import { other } from "@/lib/cricket/engine";

export type SquadPlayer = { id: string; name: string; role: string };
export type SquadBall = { innings: 1 | 2; ball: number; batterId: string; bowlerId: string; bat: number; bowl: number; runs: number; wicket: boolean };
export type SquadCricketState = {
  format: "squad";
  overs: number;
  teams: Record<Slot, { name: string; players: SquadPlayer[] }>;
  firstBatter: Slot;
  innings: 1 | 2;
  scores: Record<Slot, number>;
  wickets: number;
  balls: number;
  target: number | null;
  batterIndex: number;
  picks: Partial<Record<Slot, number>>;
  log: SquadBall[];
};

export function initSquadCricket(overs: number, teams: SquadCricketState["teams"], firstBatter: Slot): SquadCricketState {
  return { format: "squad", overs, teams, firstBatter, innings: 1, scores: { p1: 0, p2: 0 }, wickets: 0, balls: 0, target: null, batterIndex: 0, picks: {}, log: [] };
}

export const squadBatterOf = (s: SquadCricketState): Slot => s.innings === 1 ? s.firstBatter : other(s.firstBatter);
export const squadMaxBalls = (s: SquadCricketState) => s.overs * 6;
export const squadCurrentBatter = (s: SquadCricketState) => s.teams[squadBatterOf(s)].players[s.batterIndex] ?? null;
export const squadCurrentBowler = (s: SquadCricketState) => {
  const bowling = other(squadBatterOf(s));
  return s.teams[bowling].players[Math.floor(s.balls / 6) % s.teams[bowling].players.length] ?? null;
};

export function resolveSquadBall(input: SquadCricketState): { state: SquadCricketState; result: Slot | "draw" | null } {
  const s: SquadCricketState = { ...input, scores: { ...input.scores }, picks: { ...input.picks }, log: [...input.log] };
  if (s.picks.p1 === undefined || s.picks.p2 === undefined) return { state: s, result: null };
  const batter = squadBatterOf(s);
  const bat = s.picks[batter]!;
  const bowl = s.picks[other(batter)]!;
  const batterPlayer = squadCurrentBatter(s);
  const bowlerPlayer = squadCurrentBowler(s);
  if (!batterPlayer || !bowlerPlayer) return { state: s, result: null };
  const wicket = bat === bowl;
  const runs = wicket ? 0 : bat;
  s.balls += 1;
  s.scores[batter] += runs;
  if (wicket) { s.wickets += 1; s.batterIndex += 1; }
  s.log.push({ innings: s.innings, ball: s.balls, batterId: batterPlayer.id, bowlerId: bowlerPlayer.id, bat, bowl, runs, wicket });
  s.picks = {};
  const chased = s.innings === 2 && s.target !== null && s.scores[batter] >= s.target;
  const inningsOver = s.wickets >= 11 || s.balls >= squadMaxBalls(s) || chased;
  if (!inningsOver) return { state: s, result: null };
  if (s.innings === 1) {
    s.innings = 2;
    s.balls = 0;
    s.wickets = 0;
    s.batterIndex = 0;
    s.target = s.scores[batter] + 1;
    return { state: s, result: null };
  }
  const [a, b] = [s.scores.p1, s.scores.p2];
  return { state: s, result: a === b ? "draw" : a > b ? "p1" : "p2" };
}
