import Link from "next/link";
import { ArrowUpRight, Gamepad2, Trophy, Users, Zap } from "lucide-react";
import { GameCard } from "@/components/GameCard";

export const metadata = { title: "Games · FIASCO" };

const games = [
  { title: "LUDO", tag: "CLASSIC BOARD · 2–4 PLAYERS", description: "Roll the dice, race your tokens home and take the win.", href: "/solo/ludo", glyph: "🎲", tone: "violet" as const, note: "Local play · Bots / pass & play" },
  { title: "CARROM", tag: "SKILL & PRECISION · 2–4 PLAYERS", description: "Line up the striker, find your angle and clear the board.", href: "/solo/carrom", glyph: "◎", tone: "plum" as const, note: "Local play · Practice table" },
  { title: "CHESS", tag: "STRATEGY · 1V1", description: "Think ahead, play the computer or challenge another player.", href: "/play/chess", glyph: "♞", tone: "violet" as const, note: "Computer · Ranked · Private rooms" },
  { title: "HAND CRICKET", tag: "QUICK PLAY · 1V1", description: "Pick your number, read your rival and build an innings.", href: "/play/cricket", glyph: "🏏", tone: "plum" as const, note: "Practice · Quick match · Private rooms" },
];

export default function GamesPage() {
  return (
    <div className="rise space-y-7 pb-8">
      <header className="relative overflow-hidden rounded-[1.8rem] border border-violet/25 bg-[radial-gradient(ellipse_at_85%_0%,rgba(151,91,255,.28),transparent_48%),linear-gradient(135deg,#211638,#100d19_72%)] p-5 sm:p-8">
        <div className="pointer-events-none absolute -right-8 -top-10 text-[10rem] leading-none opacity-[.08]">✦</div>
        <div className="relative">
          <p className="eyebrow"><Zap className="mr-1 inline h-3.5 w-3.5"/> THE FIASCO ARCADE</p>
          <h1 className="h-display mt-3 text-4xl tracking-tight sm:text-5xl">Pick a game.<br/><span className="text-lavender">Make it count.</span></h1>
          <p className="mt-3 max-w-md text-sm leading-6 text-white/65">Quick matches, classic board games and friendly rivalries. Jump in whenever you're ready.</p>
          <div className="mt-5 flex flex-wrap gap-2 text-xs font-bold text-white/70">
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-2"><Gamepad2 className="mr-1 inline h-3.5 w-3.5"/> 4 games</span>
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-2"><Users className="mr-1 inline h-3.5 w-3.5"/> Solo & friends</span>
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-2"><Trophy className="mr-1 inline h-3.5 w-3.5"/> Compete & improve</span>
          </div>
        </div>
      </header>
      <section>
        <div className="mb-4 flex items-end justify-between gap-3"><div><p className="eyebrow">GAME LIBRARY</p><h2 className="h-display mt-1 text-2xl sm:text-3xl">Find your next obsession.</h2></div><span className="text-xs text-muted">4 games available</span></div>
        <div className="grid gap-3 sm:grid-cols-2">
          {games.map((game) => <GameCard key={game.title} {...game}/>)}
        </div>
      </section>
      <section className="grid gap-3 sm:grid-cols-2">
        <Link href="/leaderboard" className="group flex items-center justify-between rounded-2xl border border-violet/20 bg-white/[.035] p-4 transition hover:border-violet/50">
          <span><span className="eyebrow">THE COMPETITION</span><span className="mt-1 block font-black">Leaderboards</span><span className="mt-1 block text-xs text-muted">See who's on top.</span></span><Trophy className="h-6 w-6 text-[#f4c76b] transition group-hover:scale-110"/>
        </Link>
        <Link href="/friends" className="group flex items-center justify-between rounded-2xl border border-violet/20 bg-white/[.035] p-4 transition hover:border-violet/50">
          <span><span className="eyebrow">BRING YOUR CREW</span><span className="mt-1 block font-black">Play with friends</span><span className="mt-1 block text-xs text-muted">Challenge someone to a match.</span></span><Users className="h-6 w-6 text-lavender transition group-hover:scale-110"/>
        </Link>
      </section>
    </div>
  );
}
