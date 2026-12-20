import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { MatchRow } from "@/components/MatchRow";
import { ACHIEVEMENTS, levelProgress } from "@/lib/constants";
import type { getProfile } from "@/lib/server/queries";

type P = NonNullable<Awaited<ReturnType<typeof getProfile>>>;

export function ProfileView({ p, showHistoryLinks = false }: { p: P; showHistoryLinks?: boolean }) {
  const { u, stats, achievements, college, department, history, chessRank, cricketRank, posts } = p;
  const lv = levelProgress(u.xp);
  const earned = new Set(achievements.map((a) => a.key));
  return (
    <div className="profile-page space-y-6">
      <section className="profile-hero">
        <div className="flex items-start gap-4">
          <Avatar id={u.avatar} size={88} className="profile-avatar" />
          <div className="min-w-0 flex-1">
            <p className="profile-eyebrow">{showHistoryLinks ? "YOUR PROFILE" : "COMMUNITY PROFILE"}</p>
            <h1 className="h-display mt-1 truncate text-3xl">{u.displayName}</h1>
            <p className="mt-1 text-sm font-semibold text-violet-200">@{u.username}</p>
            {u.verification === "verified" && <span className="profile-verified mt-3 inline-flex items-center gap-1.5"><span>✓</span> VERIFIED</span>}
          </div>
        </div>
        {u.bio && <p className="profile-bio">{u.bio}</p>}
        <div className="profile-meta">
          {college && <span>{college}</span>}
          {department && <span>{department}</span>}
          <span>Level {lv.level}</span>
        </div>
        <div className="profile-actions">
          {showHistoryLinks ? (
            <>
              <Link href="/leaderboard" className="profile-action-primary">Explore players <span>↗</span></Link>
              <Link href="/friends" className="profile-action-secondary">Your friends</Link>
            </>
          ) : (
            <>
              <Link href="/profile" className="profile-action-primary">My profile <span>↗</span></Link>
              <Link href="/community" className="profile-action-secondary">Community</Link>
            </>
          )}
        </div>
      </section>
      <section className="profile-level-card">
        <div className="flex items-end justify-between gap-3">
          <div><p className="profile-eyebrow">FIASCO LEVEL</p><p className="h-display text-4xl text-violet-200">{lv.level}</p></div>
          <p className="text-sm font-bold text-muted">{u.xp.toLocaleString()} XP</p>
        </div>
        <div className="profile-progress mt-4"><div style={{ width: `${lv.pct}%` }} /></div>
        <p className="mt-2 text-xs text-muted">Keep playing to earn XP and unlock achievements.</p>
      </section>
      <section className="profile-game-grid">
        {[
          { g: "Chess", icon: "♞", rating: u.chessRating, rank: chessRank, s: stats.chess },
          { g: "Hand Cricket", icon: "🏏", rating: u.cricketRating, rank: cricketRank, s: stats.cricket },
        ].map((x) => <div key={x.g} className="profile-game-card">
          <p className="profile-eyebrow">{x.icon} {x.g}</p><p className="h-display mt-2 text-4xl">{x.rating.toLocaleString()}</p>
          <p className="mt-2 text-xs font-semibold text-muted">{x.rank ? <span className="text-violet-200">Rank #{x.rank}</span> : "Unranked"} <span className="mx-1">·</span> {x.s.wins}W / {x.s.total} played</p>
        </div>)}
      </section>
      <section className="profile-record-grid">
        {[[ "Games", stats.total ], [ "Wins", stats.wins ], [ "Losses", stats.losses ], [ "Draws", stats.draws ]].map(([label, value]) =>
          <div key={label as string} className="profile-record-card"><p className="h-display text-2xl">{value}</p><p>{label}</p></div>
        )}
      </section>
      <section className="profile-section">
        <div className="mb-3 flex items-end justify-between gap-3"><div><p className="profile-eyebrow">YOUR MILESTONES</p><h2 className="h-display text-2xl">Achievements</h2></div><span className="text-xs font-semibold text-muted">{earned.size}/{Object.keys(ACHIEVEMENTS).length} unlocked</span></div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {Object.entries(ACHIEVEMENTS).map(([k, a]) => {
            const on = earned.has(k);
            return <div key={k} className={`profile-achievement ${on ? "is-earned" : "is-locked"}`} title={a.desc}>
              <p className={`text-3xl ${on ? "" : "grayscale"}`}>{a.icon}</p><p className="mt-2 text-xs font-extrabold leading-tight">{a.name}</p><p className="mt-1 text-[10px] leading-tight text-muted">{a.desc}</p>
            </div>;
          })}
        </div>
      </section>
      <section className="profile-section">
        <div className="mb-3 flex items-end justify-between gap-3"><div><p className="profile-eyebrow">COMMUNITY</p><h2 className="h-display text-2xl">Recent posts</h2></div><Link href="/community" className="text-xs font-bold text-violet-200 hover:text-white">View community ↗</Link></div>
        {posts.length ? <div className="space-y-3">{posts.map((post) => <article key={post.id} className="profile-post-card">
          <div className="mb-2 flex items-center justify-between gap-3"><span className="profile-post-category">{post.category}</span><span className="text-xs text-muted">{new Date(post.createdAt).toLocaleDateString()}</span></div>
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{post.body}</p>
        </article>)}</div> : <div className="profile-empty"><p className="font-semibold">No public posts yet</p><p className="mt-1 text-sm text-muted">When this player shares a community discussion, it will appear here.</p></div>}
      </section>
      <section className="profile-section">
        <div className="mb-3"><p className="profile-eyebrow">RECENT ACTIVITY</p><h2 className="h-display text-2xl">Match history</h2></div>
        {history.length ? <div className="space-y-2">{history.map((m) => <MatchRow key={m.id} m={m} link={showHistoryLinks} />)}</div> : <div className="profile-empty text-sm text-muted">No matches played yet.</div>}
      </section>
    </div>
  );
}
