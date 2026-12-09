"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client/api";
import { Avatar } from "@/components/Avatar";
import { GAME_LABEL } from "@/lib/constants";

export interface ChallengeItem {
  id: string;
  game: string;
  config: Record<string, unknown>;
  isRematch: boolean;
  fromName: string;
  fromUsername: string;
  fromAvatar: string;
}

export function ChallengeList({ items }: { items: ChallengeItem[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function respond(id: string, action: "accept" | "decline") {
    setBusy(id);
    setErr(null);
    try {
      const r = await api<{ matchId?: string }>(`/api/challenges/${id}`, "PATCH", { action });
      if (r.matchId) router.push(`/match/${r.matchId}`);
      else router.refresh();
    } catch (e) {
      setErr((e as Error).message);
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-2">
      {items.map((c) => (
        <div key={c.id} className="card flex items-center gap-3">
          <Avatar id={c.fromAvatar} size={44} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-extrabold">{c.fromName}</p>
            <p className="text-sm text-muted">
              {c.isRematch ? "Wants a rematch · " : "Challenges you · "}
              {GAME_LABEL[c.game]} · {c.game === "chess" ? String(c.config.time) : `${c.config.overs} over${c.config.overs === 1 ? "" : "s"}`}
            </p>
          </div>
          <button className="btn btn-primary btn-sm" disabled={busy === c.id} onClick={() => respond(c.id, "accept")}>
            Play
          </button>
          <button className="btn btn-ghost btn-sm" disabled={busy === c.id} onClick={() => respond(c.id, "decline")} aria-label="Decline">
            ✕
          </button>
        </div>
      ))}
      {err && <p className="text-sm font-semibold text-ember">{err}</p>}
    </div>
  );
}
