import Link from "next/link";
import { ArrowUpRight, Gamepad2, MessageCircle, Sparkles, Trophy, Users } from "lucide-react";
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
  return <Link href={href} className={`game-card game-card-${tone} group`}>
    <span className="game-glyph" aria-hidden="true">{glyph}</span>
    <span className="eyebrow">{game}</span>
    <h3 className="h-display mt-12 text-4xl sm:text-5xl">{title}</h3>
    <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/70">{description}</p>
    <span className="mt-7 inline-flex items-center gap-2 text-sm font-black text-lavender">Enter arena <ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-1 group-hover:-translate-y-1" /></span>
  </Link>;
}

function GuestHome({ name }: { name: string }) {
  return <div className="space-y-10 rise">
    <header className="glass-hero overflow-hidden">
      <div className="relative z-10 max-w-2xl">
        <p className="eyebrow"><Sparkles className="mr-2 inline h-4 w-4" /> The social gaming platform</p>
        <h1 className="h-display mt-5 text-5xl leading-[0.92] sm:text-7xl">PLAY.<br /><span className="text-lavender">CONNECT.</span><br />COMPETE.</h1>
        <p className="mt-6 max-w-lg text-base leading-relaxed text-white/70 sm:text-lg">FIASCO is where quick games, real competition and community energy come together. Start playing instantly, then build your profile when you&apos;re ready.</p>
        <div className="mt-8 flex flex-wrap gap-3"><Link href="/play/chess" className="btn btn-primary">Play as {name}</Link><Link href="/community" className="btn btn-ghost">Explore community</Link><Link href="/register" className="btn btn-ghost">Create account</Link></div>
        <p className="mt-4 text-xs font-semibold uppercase tracking-[0.16em] text-white/40">Guest play is available · no registration wall</p>
      </div>
      <div className="hero-orb hero-orb-one" /><div className="hero-orb hero-orb-two" />
      <div className="hero-grid" aria-hidden="true" />
    </header>

    <section><div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow">Choose your arena</p><h2 className="h-display mt-2 text-3xl sm:text-4xl">Two ways to play. Endless rematches.</h2></div><span className="chip">Practice · friends · ranked</span></div><div className="grid gap-4 sm:grid-cols-2"><GameCard game="Strategy · 1v1" title="CHESS" description="Think ahead, play clean and sharpen your game against the computer or another player." href="/play/chess" glyph="♞" tone="violet" /><GameCard game="Mind games · 1–6" title="HAND CRICKET" description="Read the number, trust your instinct and build an innings one ball at a time." href="/play/cricket" glyph="🏏" tone="plum" /></div></section>

    <section className="grid gap-4 md:grid-cols-3"><div className="glass-panel"><Gamepad2 className="h-5 w-5 text-lavender" /><h3 className="mt-4 text-xl font-black">Play first</h3><p className="mt-2 text-sm leading-relaxed text-muted">Guest mode gets you into Chess and Hand Cricket in seconds.</p></div><div className="glass-panel"><Users className="h-5 w-5 text-lavender" /><h3 className="mt-4 text-xl font-black">Find your people</h3><p className="mt-2 text-sm leading-relaxed text-muted">Join community conversations, share a thought and keep up with events.</p></div><div className="glass-panel"><Trophy className="h-5 w-5 text-lavender" /><h3 className="mt-4 text-xl font-black">Keep your progress</h3><p className="mt-2 text-sm leading-relaxed text-muted">Create an account for ratings, friends, achievements and match history.</p></div></section>
  </div>;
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

  return <div className="space-y-8 rise">
    {verified === "1" && <p className="notice notice-success">Email verified — college features unlocked.</p>}
    {verified === "0" && <p className="notice notice-danger">That verification link is invalid or already used.</p>}
    <header className="glass-hero compact-hero"><div className="relative z-10 flex flex-wrap items-end gap-5"><Link href="/profile"><Avatar id={user.avatar} size={64} /></Link><div className="min-w-0 flex-1"><p className="eyebrow">{greeting()} · FIASCO PLAYER</p><h1 className="h-display mt-2 truncate text-4xl sm:text-5xl">{user.displayName}</h1><p className="mt-2 truncate text-sm text-white/60">{home.college ?? "Independent player"}</p></div><Link href="/community" className="btn btn-ghost btn-sm"><MessageCircle className="h-4 w-4" /> Community</Link></div><div className="hero-orb hero-orb-two" /></header>

    <section className="card-spotlight"><div className="flex items-end justify-between gap-4"><div><p className="label !mb-1">FIASCO level</p><p className="h-display text-5xl text-lavender">{lv.level}</p></div><p className="text-right text-sm font-bold text-white/60">{user.xp} XP · {lv.needed - lv.into} to level {lv.level + 1}</p></div><div className="mt-4 h-2.5 overflow-hidden rounded-full bg-black/40"><div className="progress-violet h-full rounded-full transition-all" style={{ width: `${lv.pct}%` }} /></div></section>
    {home.active && <Link href={`/match/${home.active.id}`} className="notice notice-success flex items-center justify-between"><span>● You have a match in progress</span><span className="btn btn-primary btn-sm">Resume</span></Link>}

    <section className="grid grid-cols-2 gap-3"><div className="card"><p className="label !mb-1">Chess rating</p><p className="h-display text-4xl">{user.chessRating}</p><p className="mt-1 text-xs font-bold text-muted">{user.chessRanked === 0 ? "Unranked · play Quick Match" : `${user.chessRanked} ranked games`}</p></div><div className="card"><p className="label !mb-1">Hand Cricket rating</p><p className="h-display text-4xl">{user.cricketRating}</p><p className="mt-1 text-xs font-bold text-muted">{user.cricketRanked === 0 ? "Unranked · play Quick Match" : `${user.cricketRanked} ranked games`}</p></div></section>

    <section><div className="mb-4 flex items-end justify-between"><div><p className="eyebrow">Your arenas</p><h2 className="h-display mt-2 text-3xl">Choose your next game</h2></div></div><div className="grid gap-3 sm:grid-cols-2"><GameCard game="1v1 · timed" title="CHESS" description="Computer, friends, rooms and rated Quick Match." href="/play/chess" glyph="♞" tone="violet" /><GameCard game="Mind games · 1–6" title="HAND CRICKET" description="Outsmart your rival ball by ball." href="/play/cricket" glyph="🏏" tone="plum" /></div></section>

    <section><h2 className="mb-3 text-sm font-black uppercase tracking-[0.2em] text-muted">Quick Match</h2><div className="grid grid-cols-2 gap-3"><QuickMatchButton game="chess" config={{ time: "10+0" }} label="♞ Chess 10+0" className="btn btn-primary w-full" locked={locked} /><QuickMatchButton game="cricket" config={{ overs: 2 }} label="🏏 Cricket · 2 overs" className="btn btn-ghost w-full" locked={locked} /></div></section>

    <CommunityPreview />
    <section><h2 className="mb-3 text-sm font-black uppercase tracking-[0.2em] text-muted">Friend challenges</h2>{home.incoming.length ? <ChallengeList items={home.incoming} /> : <div className="card text-sm text-muted">No challenges right now. <Link href="/friends" className="font-bold text-lavender">Add friends</Link> to challenge them.</div>}</section>

    <section className="grid gap-3 sm:grid-cols-2"><div className="card"><h2 className="label">College leaderboard</h2>{locked ? <p className="text-sm text-muted">Verify your college membership to see rankings.</p> : <div className="space-y-2">{[["Chess", home.chessRank], ["Hand Cricket", home.cricketRank]].map(([g, r]) => <div key={g as string} className="flex items-center justify-between rounded-xl bg-panel-2 px-3 py-2.5"><span className="font-bold">{g}</span><span className={`font-black ${r ? "text-lavender" : "text-muted"}`}>{r ? `#${r}` : "Unranked"}</span></div>)}<Link href="/leaderboard" className="block pt-1 text-sm font-bold text-lavender">View leaderboards →</Link></div>}</div><div className="card"><h2 className="label">Recent achievements</h2>{home.achievements.length ? <div className="space-y-2">{home.achievements.slice(0, 3).map((a) => { const d = ACHIEVEMENTS[a.key]; return d ? <div key={a.key} className="flex items-center gap-3 rounded-xl bg-panel-2 px-3 py-2"><span className="text-2xl">{d.icon}</span><div><p className="text-sm font-extrabold">{d.name}</p><p className="text-xs text-muted">{d.desc}</p></div></div> : null; })}</div> : <p className="text-sm text-muted">Win your first game to earn an achievement.</p>}</div></section>
    <section><div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-black uppercase tracking-[0.2em] text-muted">Recent matches</h2><Link href="/history" className="text-sm font-bold text-lavender">See all</Link></div>{home.recent.length ? <div className="space-y-2">{home.recent.map((m) => <MatchRow key={m.id} m={m} />)}</div> : <div className="card text-center"><p className="text-3xl">🎮</p><p className="mt-2 font-extrabold">No matches yet</p><p className="text-sm text-muted">Play the computer to warm up, then jump into Quick Match.</p></div>}</section>
  </div>;
}
