"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Avatar, ComputerAvatar } from "@/components/Avatar";
import { PIECE_GLYPH, type Color } from "@/lib/chess/shared";

export function useNow(active: boolean, interval = 200) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(t);
  }, [active, interval]);
  return now;
}

export function fmtClock(ms: number) {
  const v = Math.max(0, ms);
  const s = Math.floor(v / 1000);
  if (v < 10_000) return `0:0${(v / 1000).toFixed(1)}`;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function GameShell({ title, backHref, online, children }: { title: string; backHref: string; online: boolean; children: React.ReactNode }) {
  return (
    <div className="mx-auto min-h-dvh w-full max-w-5xl px-3 pb-8 pt-3 sm:px-6">
      <header className="mb-3 flex items-center gap-3">
        <Link href={backHref} className="btn btn-ghost btn-sm !px-3" aria-label="Leave game">
          ←
        </Link>
        <h1 className="h-display flex-1 truncate text-lg uppercase">{title}</h1>
        <span className={`chip ${online ? "!text-lime" : "!border-danger/50 !text-danger"}`}>
          <span className={`h-2 w-2 rounded-full ${online ? "bg-lime" : "pulse-dot bg-danger"}`} />
          {online ? "LIVE" : "RECONNECTING"}
        </span>
      </header>
      {children}
    </div>
  );
}

export function PlayerBar({
  name,
  sub,
  avatar,
  computer,
  captured,
  capturedColor,
  advantage,
  clock,
  active,
}: {
  name: string;
  sub?: string;
  avatar?: string | null;
  computer?: boolean;
  captured?: string[];
  capturedColor?: Color;
  advantage?: number;
  clock?: number | null;
  active?: boolean;
}) {
  return (
    <div className={`game-player-bar flex items-center gap-3 rounded-2xl border px-3 py-2 transition ${active ? "border-lime/60 bg-forest" : "border-line bg-panel"}`}>
      {computer ? <ComputerAvatar size={40} /> : <Avatar id={avatar} size={40} />}
      <div className="min-w-0 flex-1">
        <p className="truncate font-extrabold leading-tight">{name}</p>
        <div className="flex h-5 items-center gap-1 text-xs text-muted">
          {sub && <span className="font-bold">{sub}</span>}
          <span className="ml-1 flex items-center overflow-hidden text-base leading-none">
            {captured?.map((p, i) => (
              <span key={i} className={`-mr-1 ${capturedColor === "w" ? "piece-w" : "piece-b"}`} style={{ fontSize: "1rem", WebkitTextStroke: capturedColor === "w" ? "0.6px #000" : "0.5px #ddd" }}>
                {PIECE_GLYPH[p]}
              </span>
            ))}
          </span>
          {!!advantage && advantage > 0 && <span className="ml-2 font-extrabold text-lime">+{advantage}</span>}
        </div>
      </div>
      {typeof clock === "number" && (
        <span className={`h-display min-w-[5.2rem] rounded-xl px-3 py-2 text-right text-2xl tabular-nums ${active ? (clock < 30_000 ? "bg-danger/20 text-danger" : "bg-lime text-black") : "bg-panel-2 text-white/80"}`}>{fmtClock(clock)}</span>
      )}
    </div>
  );
}

export function MoveList({ moves }: { moves: string[] }) {
  const rows: [string, string?][] = [];
  for (let i = 0; i < moves.length; i += 2) rows.push([moves[i], moves[i + 1]]);
  return (
    <div className="game-move-list card max-h-64 overflow-y-auto !p-3 text-sm lg:max-h-[28rem]">
      <p className="label">Moves</p>
      {rows.length === 0 ? (
        <p className="text-muted">No moves yet.</p>
      ) : (
        <ol className="grid grid-cols-[2rem_1fr_1fr] gap-x-2 gap-y-1 font-mono">
          {rows.map((r, i) => (
            <li key={i} className="contents">
              <span className="text-muted">{i + 1}.</span>
              <span className={`font-bold ${i * 2 === moves.length - 1 ? "text-lime" : ""}`}>{r[0]}</span>
              <span className={`font-bold ${i * 2 + 1 === moves.length - 1 ? "text-lime" : ""}`}>{r[1] ?? ""}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function ResultCard({
  outcome,
  reason,
  ratingChange,
  xp,
  children,
  tie,
}: {
  outcome: "win" | "loss" | "draw";
  reason?: string | null;
  ratingChange?: number | null;
  xp?: number | null;
  tie?: boolean;
  children?: React.ReactNode;
}) {
  const t = outcome === "win" ? { h: "VICTORY", c: "text-lime", b: "border-lime/60 bg-forest" } : outcome === "loss" ? { h: "DEFEAT", c: "text-danger", b: "border-danger/40 bg-panel" } : { h: tie ? "TIE" : "DRAW", c: "text-ember", b: "border-ember/40 bg-panel" };
  return (
    <div className={`game-result-card pop card ${t.b} space-y-3 text-center`}>
      <h2 className={`h-display text-5xl ${t.c}`}>{t.h}</h2>
      {reason && <p className="text-sm font-bold capitalize text-muted">by {reason}</p>}
      <div className="flex justify-center gap-3">
        {ratingChange !== null && ratingChange !== undefined && (
          <div className="rounded-xl bg-panel-2 px-4 py-2">
            <p className="label !mb-0">Rating</p>
            <p className={`h-display text-2xl ${ratingChange >= 0 ? "text-lime" : "text-danger"}`}>
              {ratingChange >= 0 ? "+" : ""}
              {ratingChange}
            </p>
          </div>
        )}
        <div className="rounded-xl bg-panel-2 px-4 py-2">
          <p className="label !mb-0">XP earned</p>
          <p className="h-display text-2xl text-violet">+{xp ?? 0}</p>
        </div>
      </div>
      {children}
    </div>
  );
}
