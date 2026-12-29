import Link from "next/link";
import { ArrowRight, ArrowUpRight, MessageCircle, Sparkles, Zap } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { QuickMatchButton } from "@/components/QuickMatchButton";
import { CommunityPreview } from "@/components/CommunityPreview";
import { getCurrentUser, isVerified } from "@/lib/server/auth";
import { getHome, getLeaderboard } from "@/lib/server/queries";
import "./home.css";

export const dynamic = "force-dynamic";

function Brand() {
  return <Link href="/" className="home-brand" aria-label="FIASCO home"><span className="home-brand-mark">F</span><span>FIASCO</span></Link>;
}

function MainNav() {
  return <nav className="home-nav" aria-label="Main navigation"><Link href="/play">Play</Link><Link href="/auction">Auctions</Link><Link href="/community">Community</Link></nav>;
}

function ActivityCard({ href, title, label, description, glyph, tone }: { href: string; title: string; label: string; description: string; glyph: string; tone: "chess" | "cricket" | "auction" }) {
  return <Link href={href} className={`activity-card activity-${tone}`}><span className="activity-card-top"><span className="activity-symbol" aria-hidden="true">{glyph}</span><span className="activity-arrow" aria-hidden="true">↗</span></span><span className="activity-label">{label}</span><strong>{title}</strong><span className="activity-description">{description}</span></Link>;
}

function Activities({ signedIn = false }: { signedIn?: boolean }) {
  return <div className="activity-grid">
    <ActivityCard href="/play/chess" title="Chess" label="STRATEGY · 1V1" description="Challenge a friend or sharpen your moves." glyph="♞" tone="chess" />
    <ActivityCard href="/play/cricket" title="Hand cricket" label="QUICK PLAY" description="Pick your number. Build your innings." glyph="6" tone="cricket" />
    <ActivityCard href={signedIn ? "/auction" : "/register"} title="Cricket auctions" label="LIVE COMPETITION" description={signedIn ? "Build a squad with your friends." : "Join an auction with your friends."} glyph="₹" tone="auction" />
  </div>;
}

function Footer({ signedIn = false }: { signedIn?: boolean }) {
  return <footer className="home-footer"><Brand /><span className="home-footer-line">Play. Connect. Compete.</span><nav aria-label="Footer navigation"><Link href="/play">Games</Link><Link href="/community">Community</Link><Link href={signedIn ? "/profile" : "/login"}>{signedIn ? "Profile" : "Log in"}</Link></nav></footer>;
}

function GuestMobileNav() {
  return <nav className="home-mobile-nav" aria-label="Mobile navigation"><Link href="/" aria-current="page"><span>⌂</span>Home</Link><Link href="/play"><span>♞</span>Play</Link><Link href="/auction"><span>₹</span>Auction</Link><Link href="/community"><span>◉</span>Community</Link></nav>;
}

function GuestHome() {
  return <main className="home home-guest rise">
    <div className="home-shell">
      <header className="home-top"><Brand /><MainNav /><div className="home-auth-links"><Link href="/login" className="home-login">Log in</Link><Link href="/register" className="btn btn-primary btn-sm">Join FIASCO <ArrowUpRight className="h-4 w-4" /></Link></div></header>
      <section className="home-hero" aria-labelledby="home-title">
        <div className="home-hero-copy">
          <span className="home-kicker"><Sparkles className="h-4 w-4" /> YOUR NEXT FAVOURITE PLACE TO PLAY</span>
          <h1 id="home-title">PLAY.<br />CONNECT.<br /><span>COMPETE.</span></h1>
          <p>Games, friendly competition and shared moments. All in one place.</p>
          <div className="home-cta"><Link href="/register" className="btn btn-primary">Get started <ArrowUpRight className="h-4 w-4" /></Link><Link href="/play" className="btn btn-ghost">Explore games</Link></div>
          <div className="home-hero-footnote"><i /> MADE FOR PLAYING TOGETHER</div>
        </div>
        <div className="home-hero-art" aria-label="FIASCO activities preview">
          <div className="hero-orbit hero-orbit-one" /><div className="hero-orbit hero-orbit-two" /><div className="hero-art-label">THE FIASCO UNIVERSE <span>01 — 03</span></div>
          <div className="hero-feature hero-feature-main"><span className="hero-feature-icon">♞</span><span className="hero-feature-meta">THINK AHEAD</span><strong>Make<br />your move.</strong><span className="hero-feature-bottom">CHESS <span>↗</span></span></div>
          <div className="hero-feature hero-feature-small hero-feature-top"><span className="hero-small-symbol">6</span><span><b>Hand cricket</b><small>Quick rounds. Big fun.</small></span></div>
          <div className="hero-feature hero-feature-small hero-feature-bottom-card"><span className="hero-small-symbol">₹</span><span><b>Player auctions</b><small>Build your dream squad.</small></span></div>
          <span className="hero-art-spark hero-spark-one">✳</span><span className="hero-art-spark hero-spark-two">✦</span>
        </div>
      </section>
      <section className="home-section"><div className="home-section-heading"><div><span className="home-eyebrow">PICK YOUR PLAY</span><h2>Find your kind of fun.</h2></div><Link href="/play" className="home-section-link">Explore everything <ArrowUpRight className="inline h-4 w-4" /></Link></div><Activities /></section>
      <section className="home-community-wrap"><div className="home-section-heading"><div><span className="home-eyebrow">BUILT AROUND PEOPLE</span><h2>Better when we're together.</h2></div><Link href="/community" className="home-section-link">Visit community <ArrowUpRight className="inline h-4 w-4" /></Link></div><CommunityPreview /></section>
      <Footer />
    </div>
    <GuestMobileNav />
  </main>;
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

  return <main className="home home-member rise">
    <div className="home-shell">
      {verified === "1" && <p className="notice notice-success">Email verified — college features unlocked.</p>}
      {verified === "0" && <p className="notice notice-danger">That verification link is invalid or already used.</p>}
      <section className="member-welcome">
        <div className="member-welcome-copy"><span className="home-kicker"><i /> YOUR FIASCO SPACE</span><div className="member-identity"><Link href="/profile" className="member-avatar"><Avatar id={user.avatar} size={54} /></Link><div><span className="home-eyebrow">{greeting()} · PLAYER</span><h1>{user.displayName}</h1><p>{home.college ?? "Independent player"} <span className="welcome-separator">/</span> Ready for your next game?</p></div></div></div>
        <Link href="/play" className="btn btn-primary">Find a game <ArrowUpRight className="h-4 w-4" /></Link>
      </section>
      {home.active && <Link href={`/match/${home.active.id}`} className="resume-panel"><div><span className="home-eyebrow">PICK UP WHERE YOU LEFT OFF</span><h2>Your match is waiting.</h2><p>Jump back into your active game.</p></div><span className="btn btn-primary">Resume match <ArrowRight className="h-4 w-4" /></span></Link>}
      <section className="home-section"><div className="home-section-heading"><div><span className="home-eyebrow">CHOOSE YOUR NEXT MOVE</span><h2>What are we playing?</h2></div><Link href="/play" className="home-section-link">All games <ArrowUpRight className="inline h-4 w-4" /></Link></div><Activities signedIn /><div className="home-quick"><div className="quick-match-heading"><Zap className="h-4 w-4" /><h3>Quick match</h3><span>JUMP RIGHT IN</span></div><div className="quick-match-actions"><QuickMatchButton game="chess" config={{ time: "10+0" }} label="Chess · 10+0" className="btn btn-primary w-full" locked={locked} /><QuickMatchButton game="cricket" config={{ overs: 2 }} label="Cricket · 2 overs" className="btn btn-ghost w-full" locked={locked} /></div>{locked && <p className="home-note">Verify your account to unlock ranked matchmaking.</p>}</div></section>
      <section className="home-community-wrap"><div className="home-section-heading"><div><span className="home-eyebrow">YOUR PEOPLE</span><h2>What's happening?</h2></div><Link href="/community" className="home-section-link">Open community <ArrowUpRight className="inline h-4 w-4" /></Link></div><CommunityPreview /></section>
      <section className="home-section"><div className="home-section-heading"><div><span className="home-eyebrow">THE COMPETITION</span><h2>Top chess players</h2></div><Link href="/leaderboard" className="home-section-link">Full rankings <ArrowUpRight className="inline h-4 w-4" /></Link></div>
        {locked ? <p className="home-note">Verify your college membership to see the leaderboard.</p> : topPlayers.length ? <ol className="leaderboard-list">{topPlayers.map((player, index) => <li key={player.id} className="leaderboard-row"><span className="leaderboard-rank">{String(index + 1).padStart(2, "0")}</span><div className="leaderboard-player"><b>{player.displayName}</b><small>@{player.username}</small></div><span className="leaderboard-rating">Rating <b>{player.rating}</b></span></li>)}</ol> : <p className="home-note">No verified ranked chess players yet.</p>}
      </section>
      <Footer signedIn />
    </div>
  </main>;
}
