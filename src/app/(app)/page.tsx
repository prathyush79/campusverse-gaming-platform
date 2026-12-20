import Link from "next/link";
import { ArrowRight, ArrowUpRight, Gamepad2, MessageCircle, Swords, Zap } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { QuickMatchButton } from "@/components/QuickMatchButton";
import { CommunityPreview } from "@/components/CommunityPreview";
import { getCurrentUser, isVerified } from "@/lib/server/auth";
import { getHome } from "@/lib/server/queries";

export const dynamic = "force-dynamic";

function Brand() {
  return <Link href="/" aria-label="FIASCO home" className="fiasco-brand"><span className="brand-mark">F</span><span>FIASCO</span></Link>;
}

function GameShortcut({ href, icon, title, detail }: { href: string; icon: string; title: string; detail: string }) {
  return <Link href={href} className="daily-game-shortcut"><span className="daily-game-icon" aria-hidden="true">{icon}</span><span className="min-w-0 flex-1"><span className="block text-sm font-bold">{title}</span><span className="mt-1 block truncate text-xs text-white/45">{detail}</span></span><ArrowUpRight className="h-4 w-4 text-white/35" /></Link>;
}

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

function GuestHome() {
  return (
    <main className="daily-home rise">
      <header className="daily-topbar">
        <Brand />
        <div className="flex items-center gap-2">
          <Link href="/login" className="daily-login">Log in</Link>
          <Link href="/register" className="btn btn-primary btn-sm">Join</Link>
        </div>
      </header>
      <section className="daily-intro">
        <p className="eyebrow">A PLACE TO DROP IN</p>
        <h1 className="h-display">Less scrolling.<br /><span>More living.</span></h1>
        <p className="mt-3 max-w-lg text-sm leading-6 text-white/55">Catch up with people, share a thought or start a quick game.</p>
      </section>
      <CommunityPreview />
      <section className="daily-games-section">
        <div className="daily-section-heading"><div><p className="eyebrow">TAKE A BREAK</p><h2 className="h-display mt-2 text-xl">Play something</h2></div><Link href="/play" className="section-link">All games <ArrowUpRight className="h-4 w-4" /></Link></div>
        <div className="grid gap-2 sm:grid-cols-2">
          <GameShortcut href="/play/chess" icon="♞" title="Chess" detail="A little strategy" />
          <GameShortcut href="/play/cricket" icon="🏏" title="Hand Cricket" detail="Quick rounds with friends" />
        </div>
      </section>
      <section className="daily-join-note"><div><p className="font-bold">Make FIASCO yours.</p><p className="mt-1 text-xs text-white/45">Join to post, play and keep your progress.</p></div><Link href="/register" className="daily-join-link">Create account <ArrowRight className="h-4 w-4" /></Link></section>
    </main>
  );
}

export default async function HomePage({ searchParams }: { searchParams: Promise<{ verified?: string }> }) {
  const user = await getCurrentUser();
  if (!user) return <GuestHome />;

  const { verified } = await searchParams;
  const home = await getHome(user);
  const locked = !isVerified(user);

  return (
    <main className="daily-home rise">
      {verified === "1" && <p className="notice notice-success">Email verified — your account is ready.</p>}
      {verified === "0" && <p className="notice notice-danger">That verification link is invalid or already used.</p>}
      <header className="daily-topbar">
        <Brand />
        <Link href="/profile" className="daily-profile-link"><Avatar id={user.avatar} size={36} /><span className="hidden text-sm font-semibold sm:inline">{user.displayName}</span><ArrowUpRight className="h-4 w-4 text-white/35" /></Link>
      </header>
      <section className="daily-intro daily-member-intro">
        <div><p className="eyebrow">{greeting()}</p><h1 className="h-display">What's happening?</h1><p className="mt-2 text-sm text-white/45">Your people. Your games. Your space.</p></div>
        <Link href="/community" className="daily-compose-link"><MessageCircle className="h-4 w-4" /> Share something</Link>
      </section>
      {home.active && <Link href={`/match/${home.active.id}`} className="daily-resume"><span className="flex items-center gap-3"><span className="daily-game-icon"><Swords className="h-5 w-5" /></span><span><span className="block text-sm font-bold">Your match is waiting</span><span className="mt-1 block text-xs text-white/45">Pick up where you left off</span></span></span><ArrowRight className="h-4 w-4 text-violet-200" /></Link>}
      <CommunityPreview />
      <section className="daily-games-section">
        <div className="daily-section-heading"><div><p className="eyebrow">WHEN YOU NEED A BREAK</p><h2 className="h-display mt-2 text-xl">Quick play</h2></div><Link href="/play" className="section-link">All games <ArrowUpRight className="h-4 w-4" /></Link></div>
        <div className="grid gap-2 sm:grid-cols-2">
          <GameShortcut href="/play/chess" icon="♞" title="Chess" detail="Strategy · 1v1" />
          <GameShortcut href="/play/cricket" icon="🏏" title="Hand Cricket" detail="Fast, friendly rounds" />
        </div>
        <div className="daily-quick-match"><span className="flex items-center gap-2 text-sm font-semibold"><Zap className="h-4 w-4 text-violet-200" /> Jump straight into a match</span><div className="grid grid-cols-2 gap-2"><QuickMatchButton game="chess" config={{ time: "10+0" }} label="Chess" className="btn btn-primary btn-sm w-full" locked={locked} /><QuickMatchButton game="cricket" config={{ overs: 2 }} label="Hand Cricket" className="btn btn-ghost btn-sm w-full" locked={locked} /></div>{locked && <p className="text-xs text-white/40">Verify your account to unlock ranked matchmaking.</p>}</div>
      </section>
      <section className="daily-stats" aria-label="Your game statistics">
        <div><span>{home.stats.total}</span><small>Matches</small></div><div><span>{home.stats.wins}</span><small>Wins</small></div><div><span>{home.stats.total ? Math.round(home.stats.wins / home.stats.total * 100) : 0}%</span><small>Win rate</small></div>
        <Link href="/history" className="daily-history-link">History <ArrowUpRight className="h-4 w-4" /></Link>
      </section>
    </main>
  );
}
