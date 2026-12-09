import Link from "next/link";
import { Avatar, ComputerAvatar } from "@/components/Avatar";
import { GAME_LABEL, MODE_LABEL, timeAgo } from "@/lib/constants";
import type { HistoryItem } from "@/lib/server/queries";

const COLORS = { win: "text-lime bg-lime/10", loss: "text-danger bg-danger/10", draw: "text-ember bg-ember/10" };
const WORD = { win: "WIN", loss: "LOSS", draw: "DRAW" };

export function MatchRow({ m, link = true }: { m: HistoryItem; link?: boolean }) {
  const body = (
    <div className="card flex items-center gap-3 transition hover:border-lime-dim">
      {m.opponentAvatar ? <Avatar id={m.opponentAvatar} size={44} /> : <ComputerAvatar size={44} />}
      <div className="min-w-0 flex-1">
        <p className="truncate font-extrabold">{m.opponent}</p>
        <p className="truncate text-sm text-muted">
          {GAME_LABEL[m.game]} · {MODE_LABEL[m.mode] ?? m.mode} · {timeAgo(m.finishedAt)}
        </p>
      </div>
      <div className="text-right">
        <span className={`rounded-lg px-2 py-1 text-xs font-black ${COLORS[m.outcome]}`}>{WORD[m.outcome]}</span>
        <p className="mt-1 text-xs font-bold text-muted">
          {m.ratingChange !== null && <span className={m.ratingChange >= 0 ? "text-lime" : "text-danger"}>{m.ratingChange >= 0 ? "+" : ""}{m.ratingChange} · </span>}
          {m.xp ? `+${m.xp} XP` : "no XP"}
        </p>
      </div>
    </div>
  );
  return link ? <Link href={`/match/${m.id}`}>{body}</Link> : body;
}
