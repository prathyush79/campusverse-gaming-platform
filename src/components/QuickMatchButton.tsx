"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client/api";
import { GAME_LABEL } from "@/lib/constants";

export function QuickMatchButton({
  game,
  config,
  label,
  className = "btn btn-primary",
  locked = false,
}: {
  game: "chess" | "cricket";
  config: Record<string, unknown>;
  label: string;
  className?: string;
  locked?: boolean;
}) {
  const router = useRouter();
  const [searching, setSearching] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [secs, setSecs] = useState(0);
  const cfg = useRef(config);
  cfg.current = config;

  useEffect(() => {
    if (!searching) return;
    let stop = false;
    const tick = async () => {
      try {
        const r = await api<{ matchId?: string }>("/api/matchmaking", "POST", { game, config: cfg.current });
        if (r.matchId && !stop) {
          stop = true;
          router.push(`/match/${r.matchId}`);
        }
      } catch (e) {
        if (!stop) {
          setErr((e as Error).message);
          setSearching(false);
        }
      }
    };
    tick();
    const poll = setInterval(tick, 2000);
    const clock = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => {
      stop = true;
      clearInterval(poll);
      clearInterval(clock);
    };
  }, [searching, game, router]);

  async function cancel() {
    setSearching(false);
    setSecs(0);
    await api("/api/matchmaking", "DELETE").catch(() => {});
  }

  return (
    <>
      <button
        className={className}
        onClick={() => {
          setErr(null);
          if (locked) {
            setErr("Verify your college membership to unlock Quick Match.");
            return;
          }
          setSecs(0);
          setSearching(true);
        }}
      >
        {label}
      </button>
      {err && <p className="mt-2 text-sm font-semibold text-ember">{err}</p>}
      {searching && (
        <div className="quick-match-overlay fixed inset-0 z-50 grid place-items-center bg-ink/95 p-6">
          <div className="quick-match-dialog pop w-full max-w-sm text-center">
            <div className="mx-auto mb-6 h-20 w-20 animate-spin rounded-full border-4 border-line border-t-violet" />
            <h2 className="h-display text-3xl">Finding an opponent</h2>
            <p className="mt-2 text-muted">
              {GAME_LABEL[game]} · students from your college only · {secs}s
            </p>
            <button className="btn btn-ghost mt-8 w-full" onClick={cancel}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </>
  );
}
