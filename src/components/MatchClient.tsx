"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client/api";
import { GAME_LABEL, MODE_LABEL } from "@/lib/constants";
import type { MatchView } from "@/lib/client/types";
import { ChessMatch } from "@/components/ChessMatch";
import { CricketMatch } from "@/components/CricketMatch";
import { FullSquadCricket } from "@/components/FullSquadCricket";
import { FullSquadCricket } from "@/components/FullSquadCricket";
import { GameShell } from "@/components/GameBits";

export function MatchClient({ id }: { id: string }) {
  const router = useRouter();
  const [view, setView] = useState<MatchView | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [online, setOnline] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const seq = useRef(0);
  const applied = useRef(0);
  const fails = useRef(0);
  const sawPending = useRef(false);
  const statusRef = useRef("active");
  const errTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchView = useCallback(async () => {
    const mine = ++seq.current;
    try {
      const v = await api<MatchView>(`/api/matches/${id}`, "GET");
      fails.current = 0;
      setOnline(true);
      if (mine < applied.current) return;
      applied.current = mine;
      statusRef.current = v.status;
      setOffset(v.serverNow - Date.now());
      setView(v);
    } catch (e) {
      const status = (e as { status?: number }).status;
      if (status === 401 || status === 403 || status === 404) setFatal((e as Error).message);
      else if (++fails.current >= 2) setOnline(false);
    }
  }, [id]);

  useEffect(() => {
    let stop = false;
    let t: ReturnType<typeof setTimeout>;
    const loop = async () => {
      await fetchView();
      if (!stop) t = setTimeout(loop, statusRef.current === "finished" ? 3000 : 1000);
    };
    loop();
    const vis = () => document.visibilityState === "visible" && fetchView();
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("online", fetchView);
    return () => {
      stop = true;
      clearTimeout(t);
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("online", fetchView);
    };
  }, [fetchView]);

  const flash = (m: string) => {
    setErr(m);
    if (errTimer.current) clearTimeout(errTimer.current);
    errTimer.current = setTimeout(() => setErr(null), 4500);
  };

  const send = useCallback(
    async (action: Record<string, unknown>) => {
      setErr(null);
      try {
        const r = await api(`/api/matches/${id}/action`, "POST", action);
        await fetchView();
        return r;
      } catch (e) {
        flash((e as Error).message);
        await fetchView();
        throw e;
      }
    },
    [id, fetchView],
  );

  const onRematch = useCallback(async () => {
    try {
      const r = (await send({ type: "rematch" })) as { matchId?: string; pending?: boolean };
      if (r.matchId) router.push(`/match/${r.matchId}`);
    } catch {
      /* flashed */
    }
  }, [send, router]);

  useEffect(() => {
    const r = view?.rematch;
    if (!r) return;
    if (r.status === "pending" && r.fromMe) sawPending.current = true;
    if (r.matchId && r.fromMe && sawPending.current) router.push(`/match/${r.matchId}`);
  }, [view?.rematch, router]);

  if (fatal)
    return (
      <GameShell title="Match" backHref="/" online>
        <div className="card mx-auto mt-10 max-w-md text-center">
          <p className="text-3xl">⚠️</p>
          <p className="mt-2 font-extrabold">{fatal}</p>
          <button className="btn btn-primary mt-4" onClick={() => router.push("/")}>
            Back home
          </button>
        </div>
      </GameShell>
    );

  if (!view)
    return (
      <GameShell title="Loading match" backHref="/" online={online}>
        <div className="grid place-items-center py-24">
          <div className="h-14 w-14 animate-spin rounded-full border-4 border-line border-t-lime" />
        </div>
      </GameShell>
    );

  const exit = () => router.push(`/play/${view.game}`);

  return (
    <GameShell title={`${GAME_LABEL[view.game]} · ${MODE_LABEL[view.mode] ?? view.mode}`} backHref={`/play/${view.game}`} online={online}>
      {!online && <p className="mb-3 rounded-xl border border-danger/40 bg-danger/10 px-4 py-2 text-sm font-bold text-red-300">Connection lost — trying to reconnect. Your game is safe on the server.</p>}
      {view.status === "waiting" ? (
        <div className="card mx-auto mt-6 max-w-md space-y-4 text-center">
          <p className="label">Private room</p>
          <p className="h-display text-6xl tracking-[0.2em] text-lime">{view.roomCode}</p>
          <p className="text-muted">Share this code with a verified student from your college. The game starts the moment they join.</p>
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-line border-t-lime" />
          <div className="grid grid-cols-2 gap-2">
            <button className="btn btn-ghost" onClick={() => navigator.clipboard?.writeText(view.roomCode ?? "").then(() => flash("Code copied"))}>
              Copy code
            </button>
            <button
              className="btn btn-danger"
              onClick={async () => {
                await send({ type: "cancel" }).catch(() => {});
                router.push(`/play/${view.game}`);
              }}
            >
              Cancel room
            </button>
          </div>
          {err && <p className="text-sm font-bold text-lime">{err}</p>}
        </div>
      ) : view.game === "chess" ? (
        <ChessMatch view={view} offset={offset} send={send} err={err} onRematch={onRematch} onExit={exit} />
      ) : (
        (view.config as Record<string, unknown>)?.format === "squad"
          ? <FullSquadCricket view={view} send={send} err={err} onExit={exit} />
          : <CricketMatch view={view} send={send} err={err} onRematch={onRematch} onExit={exit} />
      )}
    </GameShell>
  );
}
