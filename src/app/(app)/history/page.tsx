import type { Metadata } from "next";
import { MatchRow } from "@/components/MatchRow";
import { requireUser } from "@/lib/server/auth";
import { getHistory, getStats } from "@/lib/server/queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "History" };

export default async function HistoryPage() {
  const user = await requireUser();
  const [items, s] = await Promise.all([getHistory(user.id, 100), getStats(user.id)]);
  return (
    <div className="space-y-5 rise">
      <h1 className="h-display text-4xl">HISTORY</h1>
      <div className="grid grid-cols-4 gap-2 text-center">
        {[
          ["Played", s.total],
          ["Won", s.wins],
          ["Lost", s.losses],
          ["Drawn", s.draws],
        ].map(([l, v]) => (
          <div key={l as string} className="card !p-3">
            <p className="h-display text-2xl">{v}</p>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">{l}</p>
          </div>
        ))}
      </div>
      {items.length ? (
        <div className="space-y-2">
          {items.map((m) => (
            <MatchRow key={m.id} m={m} />
          ))}
        </div>
      ) : (
        <div className="card text-center">
          <p className="text-3xl">📜</p>
          <p className="mt-2 font-extrabold">Nothing here yet</p>
          <p className="text-sm text-muted">Finished matches appear here with their results and rewards.</p>
        </div>
      )}
      <p className="text-center text-xs text-muted">Practice games are listed but don’t count toward your stats.</p>
    </div>
  );
}
