// Client-safe shared constants (no server imports here).

export const AVATARS = [
  { id: "fox", emoji: "🦊", bg: "#f97316" },
  { id: "tiger", emoji: "🐯", bg: "#eab308" },
  { id: "wolf", emoji: "🐺", bg: "#64748b" },
  { id: "panda", emoji: "🐼", bg: "#22c55e" },
  { id: "owl", emoji: "🦉", bg: "#8b5cf6" },
  { id: "lion", emoji: "🦁", bg: "#f59e0b" },
  { id: "shark", emoji: "🦈", bg: "#0ea5e9" },
  { id: "dragon", emoji: "🐲", bg: "#16a34a" },
  { id: "robot", emoji: "🤖", bg: "#6366f1" },
  { id: "alien", emoji: "👽", bg: "#84cc16" },
  { id: "ninja", emoji: "🥷", bg: "#334155" },
  { id: "astronaut", emoji: "🧑‍🚀", bg: "#ec4899" },
] as const;

export const AVATAR_IDS: string[] = AVATARS.map((a) => a.id);

export function levelFromXp(xp: number) {
  return Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1;
}

export function levelProgress(xp: number) {
  const level = levelFromXp(xp);
  const floor = (level - 1) ** 2 * 100;
  const next = level ** 2 * 100;
  return {
    level,
    into: xp - floor,
    needed: next - floor,
    pct: Math.min(100, Math.round(((xp - floor) / (next - floor)) * 100)),
  };
}

export const COMPUTER_LEVELS = [
  { id: "beginner", label: "Beginner", blurb: "Plays quickly and makes plenty of mistakes." },
  { id: "easy", label: "Easy", blurb: "Sees one move ahead. Easy to out-think." },
  { id: "medium", label: "Medium", blurb: "Thinks two moves ahead. A fair fight." },
  { id: "hard", label: "Hard", blurb: "Searches deeper and punishes errors." },
] as const;
export type ComputerLevel = (typeof COMPUTER_LEVELS)[number]["id"];
export const COMPUTER_LEVEL_IDS: string[] = COMPUTER_LEVELS.map((l) => l.id);

export const TIME_CONTROLS = [
  { id: "5+0", label: "5 min", ms: 5 * 60_000 },
  { id: "10+0", label: "10 min", ms: 10 * 60_000 },
] as const;
export const TIME_CONTROL_IDS: string[] = TIME_CONTROLS.map((t) => t.id);

export const CRICKET_OVERS = [1, 2, 3, 5] as const;

export const GAME_LABEL: Record<string, string> = { chess: "Chess", cricket: "Hand Cricket" };
export const MODE_LABEL: Record<string, string> = {
  computer: "vs Computer",
  practice: "Practice",
  quick: "Quick Match",
  friend: "Friend",
  room: "Private Room",
};

export const ACHIEVEMENTS: Record<string, { name: string; desc: string; icon: string }> = {
  first_win: { name: "First Blood", desc: "Win your first game.", icon: "🏆" },
  chess_win: { name: "Knight Mover", desc: "Win a game of Chess.", icon: "♞" },
  cricket_win: { name: "Opening Batter", desc: "Win a game of Hand Cricket.", icon: "🏏" },
  games_10: { name: "Regular", desc: "Play 10 games.", icon: "🎮" },
  beat_hard: { name: "Giant Slayer", desc: "Beat the Hard computer.", icon: "🤖" },
  human_win: { name: "Campus Rival", desc: "Beat another student.", icon: "⚔️" },
  chess_1300: { name: "Rising Grandmaster", desc: "Reach a Chess rating of 1300.", icon: "📈" },
  cricket_1300: { name: "Rising Star", desc: "Reach a Hand Cricket rating of 1300.", icon: "🌟" },
  level_5: { name: "Veteran", desc: "Reach Campusverse level 5.", icon: "🔥" },
};

export function timeAgo(date: string | Date) {
  const s = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}
