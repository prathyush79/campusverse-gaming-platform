import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { ChallengeList } from "@/components/ChallengeList";
import { MatchRow } from "@/components/MatchRow";
import { CommunityPreview } from "@/components/CommunityPreview";
import { QuickMatchButton } from "@/components/QuickMatchButton";
import { ACHIEVEMENTS, levelProgress } from "@/lib/constants";
import { getCurrentGuest, getCurrentUser, isVerified, requireUser } from "@/lib/server/auth";
import { getHome } from "@/lib/server/queries";

export const dynamic = "force-dynamic";

function GuestHome({ name }: { name: string }) {
  return (
    <div className="space-y-8 rise">
      <header className="glass-hero overflow-hidden">
        <div className="relative z-10 max-w-xl">
          <p className="eyebrow">FIASCO · YOUR CAMPUS. YOUR CHAOS. YOUR WORLD.</p>
          <h1 className="h-display mt-3 text-5xl leading-[0.92] md:text-7xl">YOUR CAMPUS.<br /><span className="text-lime">YOUR GAMES.</span></h1>
          <p className="mt-5 max-w-md text-lg text-white/70">Jump into Chess and Hand Cricket now. No registration wall, no college gatekeeping — just play.</p>
          <div className="mt-7 flex flex-wrap gap-3"><Link href="/play/chess" className="btn btn-primary">Play as {name}</Link><Link href="/register" className="btn btn-ghost">Create account</Link><Link href="/login" className="btn btn-ghost">Log in</Link></div>
        </div>
      </header>
      <section><div className="mb-3 flex items-end justify-between"><div><p className="eyebrow">EXPLORE THE UNIVERSE</p><h2 className="h-display mt-1 text-3xl">Choose your arena</h2></div><span className="chip">Guest access enabled</span></div>
        <div className="grid gap-4 sm:grid-cols-2"><Link href="/play/chess" className="game-card game-card-emerald"><span className="game-glyph">♞</span><p className="chip">COMPUTER · PRACTICE</p><h3 className="h-display mt-10 text-4xl">CHESS</h3><p className="mt-2 max-w-xs text-white/70">Server-inspired board play, legal moves and a focused mobile layout.</p><span className="mt-6 inline-block font-black text-lime">Enter arena →</span></Link><Link href="/play/cricket" className="game-card game-card-violet"><span className="game-glyph">🏏</span><p className="chip">COMPUTER · PRACTICE</p><h3 className="h-display mt-10 text-4xl">HAND CRICKET</h3><p className="mt-2 max-w-xs text-white/70">Read the bowler, pick your number and build your innings.</p><span className="mt-6 inline-block font-black text-violet">Enter arena →</span></Link></div>
      </section>
      <CommunityPreview />
      <section className="grid gap-4 md:grid-cols-3"><div className="glass-panel"><p className="eyebrow">GUEST MODE</p><h3 className="mt-2 text-xl font-black">Play immediately</h3><p className="mt-2 text-sm text-muted">Your temporary identity lasts for 12 hours and never enters competitive rankings.</p></div><div className="glass-panel"><p className="eyebrow">WHEN READY</p><h3 className="mt-2 text-xl font-black">Keep your progress</h3><p className="mt-2 text-sm text-muted">Create an account later for history, XP, friends, ratings and achievements.</p></div><div className="glass-panel"><p className="eyebrow">CONNECTED PLAY</p><h3 className="mt-2 text-xl font-black">Meet other players</h3><p className="mt-2 text-sm text-muted">Casual rooms can be shared across colleges; ranked play stays account-only.</p></div></section>
    </div>
  );
}

function greeting() {
  const h = new Date().getUTCHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default async function HomePage({ searchParams }: { searchParams: Promise<{ verified?: string }> }) {
  const user = await getCurrentUser();
  const guest = user ? null : await getCurrentGuest();
  if (!user) return <GuestHome name={guest?.displayName ?? "Guest"} />;
  const { verified } = await searchParams;
  const home = await getHome(user);
  const lv = levelProgress(user.xp);
  const locked = !isVerified(user);

  return (
    <div className="space-y-7 rise">
      {verified === "1" && <p className="rounded-xl border border-lime/40 bg-lime/10 px-4 py-3 font-bold text-lime">Email verified — college features unlocked!</p>}
      {verified === "0" && <p className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 font-bold text-violet-200">That verification link is invalid or already used.</p>}

      <header className="flex items-center gap-4">
        <Link href="/profile">
          <Avatar id={user.avatar} size={64} />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-muted">{greeting()},</p>
          <h1 className="h-display truncate text-3xl">{user.displayName}</h1>
          <p className="truncate text-sm text-muted">{home.college ?? "No college"}</p>
        </div>
      </header>

      <section className="card-forest">
        <div className="flex items-end justify-between">
          <div>
            <p className="label !mb-1">FIASCO level</p>
            <p className="h-display text-5xl text-lime">{lv.level}</p>
          </div>
          <p className="text-sm font-bold text-white/70">
            {user.xp} XP · {lv.needed - lv.into} to level {lv.level + 1}
          </p>
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-black/40">
          <div className="h-full rounded-full bg-lime transition-all" style={{ width: `${lv.pct}%` }} />
        </div>
      </section>

      {home.active && (
        <Link href={`/match/${home.active.id}`} className="card flex items-center justify-between border-lime/50 bg-lime/10">
          <span className="font-extrabold text-lime">● You have a match in progress</span>
          <span className="btn btn-primary btn-sm">Resume</span>
        </Link>
      )}

      <section className="grid grid-cols-2 gap-3">
        <div className="card">
          <p className="label !mb-1">Chess rating</p>
          <p className="h-display text-4xl">{user.chessRating}</p>
          <p className="mt-1 text-xs font-bold text-muted">{user.chessRanked === 0 ? "Unranked · play Quick Match" : `${user.chessRanked} ranked games`}</p>
        </div>
        <div className="card">
          <p className="label !mb-1">Hand Cricket rating</p>
          <p className="h-display text-4xl">{user.cricketRating}</p>
          <p className="mt-1 text-xs font-bold text-muted">{user.cricketRanked === 0 ? "Unranked · play Quick Match" : `${user.cricketRanked} ranked games`}</p>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-black uppercase tracking-[0.2em] text-muted">Choose your game</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Link href="/play/chess" className="card group relative overflow-hidden bg-forest transition hover:border-lime">
            <span className="absolute -right-3 -top-6 select-none text-[9rem] leading-none text-lime/15 transition group-hover:scale-110">{"\u265E\uFE0E"}</span>
            <p className="chip !bg-black/30 !text-lime">1v1 · timed</p>
            <h3 className="h-display mt-8 text-3xl">CHESS</h3>
            <p className="mt-1 text-sm text-white/70">Computer, friends, rooms and rated Quick Match.</p>
          </Link>
          <Link href="/play/cricket" className="card group relative overflow-hidden transition hover:border-violet" style={{ background: "#16152b" }}>
            <span className="absolute -right-2 -top-4 select-none text-[8rem] leading-none opacity-20 transition group-hover:scale-110">🏏</span>
            <p className="chip !bg-black/30 !text-violet">Mind games · 1–6</p>
            <h3 className="h-display mt-8 text-3xl">HAND CRICKET</h3>
            <p className="mt-1 text-sm text-white/70">Outsmart your rival ball by ball.</p>
          </Link>
        </div>
      </section>

      <CommunityPreview />

      <section>
        <h2 className="mb-3 text-sm font-black uppercase tracking-[0.2em] text-muted">Quick Match</h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <QuickMatchButton game="chess" config={{ time: "10+0" }} label="♞ Chess 10+0" className="btn btn-primary w-full" locked={locked} />
          </div>
          <div>
            <QuickMatchButton game="cricket" config={{ overs: 2 }} label="🏏 Cricket · 2 overs" className="btn btn-ghost w-full" locked={locked} />
          </div>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-black uppercase tracking-[0.2em] text-muted">Friend challenges</h2>
        {home.incoming.length ? (
          <ChallengeList items={home.incoming} />
        ) : (
          <div className="card text-sm text-muted">
            No challenges right now. <Link href="/friends" className="font-bold text-lime">Add friends</Link> to challenge them.
          </div>
        )}
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <div className="card">
          <h2 className="label">College leaderboard</h2>
          {locked ? (
            <p className="text-sm text-muted">Verify your college membership to see rankings.</p>
          ) : (
            <div className="space-y-2">
              {[
                ["Chess", home.chessRank],
                ["Hand Cricket", home.cricketRank],
              ].map(([g, r]) => (
                <div key={g as string} className="flex items-center justify-between rounded-xl bg-panel-2 px-3 py-2.5">
                  <span className="font-bold">{g}</span>
                  <span className={`font-black ${r ? "text-lime" : "text-muted"}`}>{r ? `#${r}` : "Unranked"}</span>
                </div>
              ))}
              <Link href="/leaderboard" className="block pt-1 text-sm font-bold text-lime">
                View leaderboards →
              </Link>
            </div>
          )}
        </div>
        <div className="card">
          <h2 className="label">Recent achievements</h2>
          {home.achievements.length ? (
            <div className="space-y-2">
              {home.achievements.slice(0, 3).map((a) => {
                const d = ACHIEVEMENTS[a.key];
                return d ? (
                  <div key={a.key} className="flex items-center gap-3 rounded-xl bg-panel-2 px-3 py-2">
                    <span className="text-2xl">{d.icon}</span>
                    <div>
                      <p className="text-sm font-extrabold">{d.name}</p>
                      <p className="text-xs text-muted">{d.desc}</p>
                    </div>
                  </div>
                ) : null;
              })}
            </div>
          ) : (
            <p className="text-sm text-muted">Win your first game to earn an achievement.</p>
          )}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-black uppercase tracking-[0.2em] text-muted">Recent matches</h2>
          <Link href="/history" className="text-sm font-bold text-lime">
            See all
          </Link>
        </div>
        {home.recent.length ? (
          <div className="space-y-2">
            {home.recent.map((m) => (
              <MatchRow key={m.id} m={m} />
            ))}
          </div>
        ) : (
          <div className="card text-center">
            <p className="text-3xl">🎮</p>
            <p className="mt-2 font-extrabold">No matches yet</p>
            <p className="text-sm text-muted">Play the computer to warm up, then jump into Quick Match.</p>
          </div>
        )}
      </section>
    </div>
  );
}
