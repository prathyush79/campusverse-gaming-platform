import Link from "next/link";
import type { Metadata } from "next";
import { Avatar } from "@/components/Avatar";
import { isVerified, requireUser } from "@/lib/server/auth";
import { getCollegeName, getLeaderboard } from "@/lib/server/queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Leaderboard" };

export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<{ game?: string }> }) {
  const user = await requireUser();
  const { game: g } = await searchParams;
  const game = g === "cricket" ? "cricket" : "chess";
  const verified = isVerified(user);
  const [rows, college] = await Promise.all([getLeaderboard(user, game), getCollegeName(user.collegeId)]);

  return (
    <div className="leaderboard-page space-y-5 rise">
      <div>
        <p className="eyebrow">THE RANKINGS</p><h1 className="h-display mt-2 text-4xl">Leaderboard</h1>
        <p className="mt-1 text-muted">Ranked Quick Match results only</p>
      </div>
      <div className="leaderboard-switch seg">
        {(["chess", "cricket"] as const).map((x) => (
          <Link key={x} href={`/leaderboard?game=${x}`} replace scroll={false} data-on={game === x}>
            {x === "chess" ? "Chess" : "Hand Cricket"}
          </Link>
        ))}
      </div>
      {!verified ? (
        <div className="card text-center">
          <p className="text-3xl">🔒</p>
          <p className="mt-2 font-extrabold">Rankings unlock with verification</p>
          <p className="text-sm text-muted">Complete the verification shown on your profile to view and join the rankings.</p>
        </div>
      ) : rows.length === 0 ? (
        <div className="card text-center">
          <p className="text-3xl">🏁</p>
          <p className="mt-2 font-extrabold">No ranked games yet</p>
          <p className="text-sm text-muted">Play a ranked Quick Match to earn your place on the board.</p>
        </div>
      ) : (
        <ol className="space-y-2">
          {rows.map((r, i) => {
            const me = r.id === user.id;
            return (
              <li key={r.id}>
                <Link href={`/player/${r.username}`} className={`leaderboard-row-card card flex items-center gap-3 transition ${me ? "is-current" : ""}`}>
                  <span className={`h-display w-9 text-center text-2xl ${i === 0 ? "text-lime" : i === 1 ? "text-violet" : i === 2 ? "text-ember" : "text-muted"}`}>{i + 1}</span>
                  <Avatar id={r.avatar} size={44} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-extrabold">
                      {r.displayName} {me && <span className="chip ml-1 !text-lime">YOU</span>}
                    </p>
                    <p className="text-sm text-muted">@{r.username} · {r.played} ranked</p>
                  </div>
                  <span className="h-display text-2xl">{r.rating}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
