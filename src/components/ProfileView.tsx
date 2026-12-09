import { Avatar } from "@/components/Avatar";
import { MatchRow } from "@/components/MatchRow";
import { ACHIEVEMENTS, levelProgress } from "@/lib/constants";
import type { getProfile } from "@/lib/server/queries";

type P = NonNullable<Awaited<ReturnType<typeof getProfile>>>;

export function ProfileView({ p, showHistoryLinks = false }: { p: P; showHistoryLinks?: boolean }) {
  const { u, stats, achievements, college, department, history, chessRank, cricketRank } = p;
  const lv = levelProgress(u.xp);
  const earned = new Set(achievements.map((a) => a.key));
  return (
    <div className="space-y-6">
      <section className="card-forest flex items-center gap-4">
        <Avatar id={u.avatar} size={84} />
        <div className="min-w-0 flex-1">
          <h1 className="h-display truncate text-3xl">{u.displayName}</h1>
          <p className="text-sm font-bold text-lime">@{u.username}</p>
          <p className="mt-1 truncate text-sm text-white/70">
            {college ?? "No college"}
            {department ? ` · ${department}` : ""}
          </p>
          {u.verification === "verified" && <span className="chip mt-2 !text-lime">✓ VERIFIED STUDENT</span>}
        </div>
      </section>
      {u.bio && <p className="px-1 text-white/80">{u.bio}</p>}

      <section className="card">
        <div className="flex items-end justify-between">
          <div>
            <p className="label !mb-1">Campusverse level</p>
            <p className="h-display text-4xl text-lime">{lv.level}</p>
          </div>
          <p className="text-sm font-bold text-muted">{u.xp} XP</p>
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-panel-2">
          <div className="h-full rounded-full bg-lime" style={{ width: `${lv.pct}%` }} />
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3">
        {[
          { g: "Chess", icon: "♞", rating: u.chessRating, rank: chessRank, s: stats.chess },
          { g: "Hand Cricket", icon: "🏏", rating: u.cricketRating, rank: cricketRank, s: stats.cricket },
        ].map((x) => (
          <div key={x.g} className="card">
            <p className="label !mb-1">
              {x.icon} {x.g}
            </p>
            <p className="h-display text-4xl">{x.rating}</p>
            <p className="mt-1 text-xs font-bold text-muted">
              {x.rank ? <span className="text-lime">College rank #{x.rank}</span> : "Unranked"} · {x.s.wins}W / {x.s.total} played
            </p>
          </div>
        ))}
      </section>

      <section className="grid grid-cols-4 gap-2 text-center">
        {[
          ["Games", stats.total],
          ["Wins", stats.wins],
          ["Losses", stats.losses],
          ["Draws/Ties", stats.draws],
        ].map(([l, v]) => (
          <div key={l as string} className="card !p-3">
            <p className="h-display text-2xl">{v}</p>
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted">{l}</p>
          </div>
        ))}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-black uppercase tracking-[0.2em] text-muted">
          Achievements ({earned.size}/{Object.keys(ACHIEVEMENTS).length})
        </h2>
        <div className="grid grid-cols-3 gap-2">
          {Object.entries(ACHIEVEMENTS).map(([k, a]) => {
            const on = earned.has(k);
            return (
              <div key={k} className={`card !p-3 text-center ${on ? "border-lime/40" : "opacity-40"}`} title={a.desc}>
                <p className={`text-3xl ${on ? "" : "grayscale"}`}>{a.icon}</p>
                <p className="mt-1 text-xs font-extrabold leading-tight">{a.name}</p>
                <p className="mt-0.5 text-[10px] leading-tight text-muted">{a.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-black uppercase tracking-[0.2em] text-muted">Recent matches</h2>
        {history.length ? (
          <div className="space-y-2">
            {history.map((m) => (
              <MatchRow key={m.id} m={m} link={showHistoryLinks} />
            ))}
          </div>
        ) : (
          <div className="card text-sm text-muted">No matches played yet.</div>
        )}
      </section>
    </div>
  );
}
