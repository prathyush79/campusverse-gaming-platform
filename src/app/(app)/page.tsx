import Link from "next/link";
import {
  ArrowRight, ArrowUpRight, Gamepad2, MessageCircle, Sparkles, Swords, Trophy, Zap,
} from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { QuickMatchButton } from "@/components/QuickMatchButton";
import { CommunityPreview } from "@/components/CommunityPreview";
import { getCurrentUser, isVerified } from "@/lib/server/auth";
import { getHome, getLeaderboard } from "@/lib/server/queries";

export const dynamic = "force-dynamic";

function GameCard({ title, description, href, glyph, tone, meta }: {
  title: string; description: string; href: string; glyph: string;
  tone: "violet" | "plum"; meta: string;
}) {
  return (
    <Link href={href} className={`game-card game-card-${tone} group home-game-card`}>
      <span className="game-card-art" aria-hidden="true">{glyph}</span>
      <span className="eyebrow">{meta}</span>
      <h3 className="h-display mt-5 text-3xl sm:text-4xl">{title}</h3>
      <p className="mt-2 max-w-xs text-sm leading-relaxed text-white/65">{description}</p>
      <span className="mt-5 inline-flex items-center gap-2 text-sm font-extrabold text-lavender">
        Play now <ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-1 group-hover:-translate-y-1" />
      </span>
    </Link>
  );
}

function BrandMark() {
  return (
    <Link href="/" aria-label="FIASCO home" className="flex items-center gap-2.5">
      <span className="brand-mark">F</span>
      <span className="h-display text-xl tracking-[-.06em]">FIASCO</span>
    </Link>
  );
}

function GuestHome() {
  return (
    <div className="rise space-y-8 pb-10 sm:space-y-10">
      <header className="home-header">
        <BrandMark />
        <nav className="hidden items-center gap-7 text-sm font-semibold text-white/60 sm:flex" aria-label="Main navigation">
          <Link className="transition hover:text-white" href="/play">Games</Link>
          <Link className="transition hover:text-white" href="/community">Community</Link>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link href="/login" className="btn btn-ghost btn-sm">Log in</Link>
          <Link href="/register" className="btn btn-primary btn-sm">Join FIASCO</Link>
        </div>
      </header>

      <section className="home-hero">
        <div className="home-hero-copy">
          <p className="eyebrow"><Sparkles className="mr-2 inline h-4 w-4" /> YOUR NEXT FAVOURITE HANGOUT</p>
          <h1 className="h-display home-hero-title">PLAY. CONNECT.<br /><span>COMPETE.</span></h1>
          <p className="mt-5 max-w-lg text-sm leading-7 text-white/65 sm:text-base">
            Quick games. Friendly rivalries. A place to hang out, find your people and make every round count.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/play" className="btn btn-primary"><Gamepad2 className="h-4 w-4" /> Explore games</Link>
            <Link href="/community" className="btn btn-ghost">Visit the Lounge <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <p className="mt-5 text-xs font-medium text-white/35">CHESS · HAND CRICKET · COMMUNITY</p>
        </div>
        <div className="home-hero-visual" aria-label="Featured FIASCO games">
          <div className="hero-orbit hero-orbit-a" />
          <div className="hero-orbit hero-orbit-b" />
          <div className="hero-feature-card hero-feature-main">
            <span className="hero-feature-kicker">01 / STRATEGY</span>
            <span className="hero-feature-glyph">♞</span>
            <div><p className="text-xs font-bold text-white/45">MAKE YOUR MOVE</p><p className="mt-1 text-xl font-black">Chess</p></div>
          </div>
          <div className="hero-feature-card hero-feature-small">
            <span className="text-3xl">🏏</span>
            <div><p className="text-[10px] font-bold uppercase tracking-widest text-white/40">QUICK ROUNDS</p><p className="mt-1 font-extrabold">Hand Cricket</p></div>
          </div>
          <div className="hero-float-tag"><span className="h-2 w-2 rounded-full bg-violet-300" /> PLAY YOUR WAY</div>
        </div>
      </section>

      <section aria-labelledby="games-heading">
        <div className="section-heading">
          <div><p className="eyebrow">Choose your arena</p><h2 id="games-heading" className="h-display mt-2 text-2xl sm:text-3xl">Two games. Endless rematches.</h2></div>
          <Link href="/play" className="section-link">All games <ArrowUpRight className="h-4 w-4" /></Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <GameCard title="CHESS" meta="STRATEGY · 1V1" description="Challenge a friend or sharpen your moves against the computer." href="/play/chess" glyph="♞" tone="violet" />
          <GameCard title="HAND CRICKET" meta="QUICK ROUNDS · 1–6" description="Read the number, trust your instinct and build an innings." href="/play/cricket" glyph="🏏" tone="plum" />
        </div>
      </section>

      <CommunityPreview />

      <section className="guest-bottom-cta">
        <div><p className="eyebrow">Your move starts here</p><h2 className="h-display mt-2 text-2xl">Ready to join the fun?</h2><p className="mt-2 text-sm text-white/55">Create an account to play, connect and keep your progress.</p></div>
        <Link href="/register" className="btn btn-primary shrink-0">Create account <ArrowRight className="h-4 w-4" /></Link>
      </section>
    </div>
  );
}

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

export default async function HomePage({ searchParams }: { searchParams: Promise<{ verified?: string }> }) {
  const user = await getCurrentUser();
  if (!user) return <GuestHome />;

  const { verified } = await searchParams;
  const home = await getHome(user);
  const locked = !isVerified(user);
  const topPlayers = locked ? [] : await getLeaderboard(user, "chess").then((rows) => rows.slice(0, 3));
  const winRate = home.stats.total ? Math.round((home.stats.wins / home.stats.total) * 100) : 0;

  return (
    <div className="rise space-y-7 pb-8 sm:space-y-8">
      {verified === "1" && <p className="notice notice-success">Email verified — your account is ready.</p>}
      {verified === "0" && <p className="notice notice-danger">That verification link is invalid or already used.</p>}

      <header className="member-welcome">
        <div className="flex min-w-0 items-center gap-4">
          <Link href="/profile" className="member-avatar-ring"><Avatar id={user.avatar} size={52} /></Link>
          <div className="min-w-0 flex-1">
            <p className="eyebrow">{greeting()} · PLAYER</p>
            <h1 className="h-display mt-2 truncate text-2xl sm:text-3xl">{user.displayName}</h1>
            <p className="mt-1 truncate text-sm text-white/45">{home.college ?? "Independent player"}</p>
          </div>
        </div>
        <Link href="/profile" className="btn btn-ghost btn-sm">My profile <ArrowUpRight className="h-4 w-4" /></Link>
      </header>

      {home.active && (
        <Link href={`/match/${home.active.id}`} className="active-match-banner">
          <span className="flex items-center gap-3"><span className="active-match-icon"><Swords className="h-5 w-5" /></span><span><span className="block text-sm font-extrabold">Match in progress</span><span className="mt-0.5 block text-xs text-white/50">Jump back into your game</span></span></span>
          <span className="inline-flex items-center gap-2 text-sm font-extrabold text-lavender">Resume <ArrowRight className="h-4 w-4" /></span>
        </Link>
      )}

      <section aria-labelledby="games-heading">
        <div className="section-heading">
          <div><p className="eyebrow">Pick your game</p><h2 id="games-heading" className="h-display mt-2 text-2xl sm:text-3xl">Choose your arena.</h2></div>
          <Link href="/play" className="section-link">All games <ArrowUpRight className="h-4 w-4" /></Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <GameCard title="CHESS" meta="STRATEGY · 1V1" description="Play a friend or sharpen your moves against the computer." href="/play/chess" glyph="♞" tone="violet" />
          <GameCard title="HAND CRICKET" meta="QUICK ROUNDS · 1–6" description="Read the number, trust your instinct and build an innings." href="/play/cricket" glyph="🏏" tone="plum" />
        </div>
      </section>

      <section className="quick-match-panel">
        <div className="flex items-center gap-3">
          <span className="quick-match-icon"><Zap className="h-5 w-5" /></span>
          <div><p className="eyebrow">Skip the setup</p><h2 className="mt-1 text-lg font-black">Quick match</h2></div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <QuickMatchButton game="chess" config={{ time: "10+0" }} label="♞ Chess · 10 min" className="btn btn-primary w-full" locked={locked} />
          <QuickMatchButton game="cricket" config={{ overs: 2 }} label="🏏 Cricket · 2 overs" className="btn btn-ghost w-full" locked={locked} />
        </div>
        {locked && <p className="mt-3 text-xs text-white/50">Verify your account to unlock ranked matchmaking.</p>}
      </section>

      <CommunityPreview />

      <section className="member-stats" aria-label="Your game statistics">
        <div><p className="eyebrow">YOUR PROGRESS</p><div className="mt-3 grid grid-cols-3 gap-3">
          <div><p className="h-display text-2xl">{home.stats.total}</p><p className="mt-1 text-xs text-white/45">Matches</p></div>
          <div><p className="h-display text-2xl">{home.stats.wins}</p><p className="mt-1 text-xs text-white/45">Wins</p></div>
          <div><p className="h-display text-2xl">{winRate}%</p><p className="mt-1 text-xs text-white/45">Win rate</p></div>
        </div></div>
        <Link href="/history" className="section-link self-end">Match history <ArrowUpRight className="h-4 w-4" /></Link>
      </section>

      <section className="leaderboard-preview">
        <div className="section-heading">
          <div><p className="eyebrow">The competition</p><h2 className="h-display mt-2 text-2xl">Top chess players</h2></div>
          <Link href="/leaderboard" className="section-link">Rankings <ArrowUpRight className="h-4 w-4" /></Link>
        </div>
        {locked ? <p className="mt-4 text-sm text-white/50">Verify your account to unlock ranked leaderboards.</p> : topPlayers.length ? (
          <div className="mt-4 space-y-2">{topPlayers.map((player, index) => (
            <div key={player.id} className="leaderboard-row">
              <span className="leaderboard-rank">{index + 1}</span>
              <Avatar id={player.avatar} size={34} />
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{player.displayName}</p><p className="text-xs text-white/40">@{player.username}</p></div>
              <span className="font-black text-lavender">{player.rating}</span>
              <Trophy className="h-4 w-4 text-violet-300/70" />
            </div>
          ))}</div>
        ) : <p className="mt-4 text-sm text-white/50">No verified ranked chess players yet.</p>}
      </section>
    </div>
  );
}
