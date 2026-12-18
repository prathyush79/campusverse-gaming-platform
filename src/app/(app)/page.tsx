import Link from "next/link";
import { ArrowRight, ArrowUpRight, Gamepad2, MessageCircle, Sparkles, Trophy, Users, Zap } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { ChallengeList } from "@/components/ChallengeList";
import { MatchRow } from "@/components/MatchRow";
import { QuickMatchButton } from "@/components/QuickMatchButton";
import { CommunityPreview } from "@/components/CommunityPreview";
import { ACHIEVEMENTS, levelProgress } from "@/lib/constants";
import { getCurrentGuest, getCurrentUser, isVerified } from "@/lib/server/auth";
import { getHome } from "@/lib/server/queries";

export const dynamic = "force-dynamic";

function GameCard({ game, title, description, href, glyph, tone }: { game: string; title: string; description: string; href: string; glyph: string; tone: "violet" | "plum" }) {
  return (
    <Link href={href} className={`game-card game-card-${tone} group !min-h-[15rem] p-5 sm:p-6`}>
      <span className="game-glyph" aria-hidden="true">{glyph}</span>
      <span className="eyebrow">{game}</span>
      <h3 className="h-display mt-12 text-4xl sm:text-5xl">{title}</h3>
      <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/70">{description}</p>
      <span className="mt-6 inline-flex items-center gap-2 text-sm font-black text-lavender">Play now <ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-1 group-hover:-translate-y-1" /></span>
    </Link>
  );
}

function GuestHome({ name }: { name: string }) {
  return (
    <div className="rise space-y-6 pb-8 sm:space-y-8">
      <header className="glass-hero relative overflow-hidden !rounded-[1.8rem] !p-5 sm:!p-8">
        <div className="hero-orb hero-orb-one" />
        <div className="hero-orb hero-orb-two" />
        <div className="hero-grid" aria-hidden="true" />
        <div className="relative z-10 max-w-2xl">
          <p className="eyebrow"><Sparkles className="mr-2 inline h-4 w-4" /> PLAY · CONNECT · COMPETE</p>
          <h1 className="h-display mt-4 text-[2.8rem] leading-[.94] tracking-[-.07em] sm:text-6xl">LESS SCROLL.<br /><span className="text-lavender">MORE PLAY.</span></h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-white/65">Quick games. Friendly rivalries. A place to hang out.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/play" className="btn btn-primary"><Gamepad2 className="h-4 w-4" /> Play now</Link>
            <Link href="/community" className="btn btn-ghost">Explore Lounge <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </div>
      </header>

      <section>
        <div className="mb-4 flex items-end justify-between gap-4"><div><p className="eyebrow">Pick your game</p><h2 className="h-display mt-1 text-2xl sm:text-3xl">Choose your arena.</h2></div><Link href="/play" className="inline-flex items-center gap-1 text-xs font-bold text-lavender">All games <ArrowUpRight className="h-4 w-4" /></Link></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <GameCard game="Strategy · 1v1" title="CHESS" description="Challenge a friend or sharpen your moves against the computer." href="/play/chess" glyph="♞" tone="violet" />
          <GameCard game="Quick rounds · 1–6" title="HAND CRICKET" description="Read the number, trust your instinct and build an innings." href="/play/cricket" glyph="🏏" tone="plum" />
        </div>
      </section>

      <CommunityPreview />
    </div>
  );
}
function greeting() { const h = new Date().getUTCHours(); return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; }

export default async function HomePage({ searchParams }: { searchParams: Promise<{ verified?: string }> }) {
  const user = await getCurrentUser();
  const guest = user ? null : await getCurrentGuest();
  if (!user) return <GuestHome name={guest?.displayName ?? "Guest"} />;
  const { verified } = await searchParams;
  const home = await getHome(user);
  const lv = levelProgress(user.xp);
  const locked = !isVerified(user);

  return (
    <div className="rise space-y-7 pb-8">
      {verified === "1" && <p className="notice notice-success">Email verified — college features unlocked.</p>}
      {verified === "0" && <p className="notice notice-danger">That verification link is invalid or already used.</p>}
      <header className="glass-hero compact-hero !rounded-[1.8rem] !p-5 sm:!p-7">
        <div className="relative z-10 flex flex-wrap items-center gap-4">
          <Link href="/profile" className="rounded-2xl ring-2 ring-violet/40 ring-offset-4 ring-offset-[#171126]"><Avatar id={user.avatar} size={56} /></Link>
          <div className="min-w-0 flex-1"><p className="eyebrow">{greeting()} · PLAYER DASHBOARD</p><h1 className="h-display mt-2 truncate text-3xl sm:text-4xl">{user.displayName}</h1><p className="mt-1 truncate text-sm text-white/50">{home.college ?? "Independent player"}</p></div>
          <Link href="/community" className="btn btn-ghost btn-sm"><MessageCircle className="h-4 w-4" /> Lounge</Link>
        </div>
      </header>
      <section className="card-spotlight !rounded-2xl">
        <div className="flex items-end justify-between gap-4"><div><p className="label !mb-1">Your level</p><p className="h-display text-5xl text-lavender">{lv.level}</p></div><p className="text-right text-xs font-bold text-white/55">{user.xp} XP · {lv.needed - lv.into} to next level</p></div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-black/40"><div className="progress-violet h-full rounded-full transition-all" style={{ width: `${lv.pct}%` }} /></div>
      </section>
      {home.active && <Link href={`/match/${home.active.id}`} className="notice notice-success flex items-center justify-between"><span>● Match in progress</span><span className="btn btn-primary btn-sm">Resume</span></Link>}
      <section><div className="mb-3 flex items-center justify-between"><div><p className="eyebrow">Your stats</p><h2 className="h-display mt-1 text-2xl">Ratings</h2></div><Link href="/history" className="text-xs font-bold text-lavender">Match history <ArrowUpRight className="inline h-3 w-3" /></Link></div><div className="grid grid-cols-2 gap-3"><div className="card"><p className="label !mb-1">Chess rating</p><p className="h-display text-4xl">{user.chessRating}</p><p className="mt-1 text-xs font-bold text-muted">{user.chessRanked === 0 ? "Unranked" : `${user.chessRanked} ranked games`}</p></div><div className="card"><p className="label !mb-1">Hand Cricket</p><p className="h-display text-4xl">{user.cricketRating}</p><p className="mt-1 text-xs font-bold text-muted">{user.cricketRanked === 0 ? "Unranked" : `${user.cricketRanked} ranked games`}</p></div></div></section>
      <section><div className="mb-3"><p className="eyebrow">Jump back in</p><h2 className="h-display mt-1 text-2xl">Choose a game</h2></div><div className="grid gap-3 sm:grid-cols-2"><GameCard game="1v1 · timed" title="CHESS" description="Play the computer, invite friends or queue for a match." href="/play/chess" glyph="♞" tone="violet" /><GameCard game="Quick rounds · 1–6" title="HAND CRICKET" description="Outsmart your rival, one ball at a time." href="/play/cricket" glyph="🏏" tone="plum" /></div></section>
      <section className="rounded-2xl border border-violet/20 bg-violet/10 p-4"><div className="mb-3 flex items-center gap-2"><Zap className="h-4 w-4 text-lavender" /><h2 className="text-sm font-black uppercase tracking-[.16em]">Quick match</h2></div><div className="grid grid-cols-2 gap-3"><QuickMatchButton game="chess" config={{ time: "10+0" }} label="♞ Chess 10+0" className="btn btn-primary w-full" locked={locked} /><QuickMatchButton game="cricket" config={{ overs: 2 }} label="🏏 Cricket · 2 overs" className="btn btn-ghost w-full" locked={locked} /></div></section>
      <CommunityPreview />
      <section><div className="mb-3 flex items-center justify-between"><div><p className="eyebrow">Play together</p><h2 className="h-display mt-1 text-2xl">Friend challenges</h2></div><Link href="/friends" className="text-xs font-bold text-lavender">Find friends <ArrowUpRight className="inline h-3 w-3" /></Link></div>{home.incoming.length ? <ChallengeList items={home.incoming} /> : <div className="card text-sm text-muted">No challenges yet. Add friends and start one.</div>}</section>
      <section className="grid gap-3 sm:grid-cols-2"><div className="card"><h2 className="label">College leaderboard</h2>{locked ? <p className="text-sm text-muted">Verify your college membership to see rankings.</p> : <div className="space-y-2">{[["Chess", home.chessRank], ["Hand Cricket", home.cricketRank]].map(([g, r]) => <div key={g as string} className="flex items-center justify-between rounded-xl bg-panel-2 px-3 py-2.5"><span className="font-bold">{g}</span><span className={`font-black ${r ? "text-lavender" : "text-muted"}`}>{r ? `#${r}` : "Unranked"}</span></div>)}<Link href="/leaderboard" className="block pt-1 text-sm font-bold text-lavender">View leaderboards →</Link></div>}</div><div className="card"><h2 className="label">Recent achievements</h2>{home.achievements.length ? <div className="space-y-2">{home.achievements.slice(0, 3).map((a) => { const d = ACHIEVEMENTS[a.key]; return d ? <div key={a.key} className="flex items-center gap-3 rounded-xl bg-panel-2 px-3 py-2"><span className="text-2xl">{d.icon}</span><div><p className="text-sm font-extrabold">{d.name}</p><p className="text-xs text-muted">{d.desc}</p></div></div> : null; })}</div> : <p className="text-sm text-muted">Win your first game to earn an achievement.</p>}</div></section>
      <section><div className="mb-3 flex items-center justify-between"><div><p className="eyebrow">Your activity</p><h2 className="h-display mt-1 text-2xl">Recent matches</h2></div><Link href="/history" className="text-xs font-bold text-lavender">See all</Link></div>{home.recent.length ? <div className="space-y-2">{home.recent.map((m) => <MatchRow key={m.id} m={m} />)}</div> : <div className="card text-center"><p className="text-3xl">🎮</p><p className="mt-2 font-extrabold">No matches yet</p><p className="text-sm text-muted">Play a warm-up game, then jump into Quick Match.</p></div>}</section>
    </div>
  );
}
