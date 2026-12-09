"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client/api";
import { COMPUTER_LEVELS, CRICKET_OVERS, TIME_CONTROLS } from "@/lib/constants";
import { QuickMatchButton } from "@/components/QuickMatchButton";

type ModeId = "computer" | "quick" | "friend" | "room" | "practice";

export function Lobby({ game, verified }: { game: "chess" | "cricket"; verified: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState<ModeId | null>("computer");
  const [level, setLevel] = useState("medium");
  const [color, setColor] = useState("random");
  const [time, setTime] = useState("10+0");
  const [overs, setOvers] = useState(2);
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const config = game === "chess" ? { time } : { overs };

  async function start(mode: "computer" | "practice") {
    setBusy(true);
    setErr(null);
    try {
      if (game === "chess") {
        const c = color === "random" ? (Math.random() < 0.5 ? "w" : "b") : color;
        router.push(`/solo/chess?mode=${mode}&level=${level}&color=${c}`);
        return;
      }
      const r = await api<{ id: string }>("/api/matches", "POST", { game, mode, level, config });
      router.push(`/match/${r.id}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  async function room(kind: "create" | "join") {
    setBusy(true);
    setErr(null);
    try {
      const r =
        kind === "create"
          ? await api<{ id: string }>("/api/matches", "POST", { game, mode: "room", config })
          : await api<{ id: string }>("/api/matches/join", "POST", { code });
      router.push(`/match/${r.id}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  const Settings = (
    <div className="space-y-3">
      {game === "chess" ? (
        <div>
          <p className="label">Time control</p>
          <div className="seg">
            {TIME_CONTROLS.map((t) => (
              <button key={t.id} data-on={time === t.id} onClick={() => setTime(t.id)}>
                {t.id}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div>
          <p className="label">Overs</p>
          <div className="seg">
            {CRICKET_OVERS.map((o) => (
              <button key={o} data-on={overs === o} onClick={() => setOvers(o)}>
                {o}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const LevelPicker = (
    <div>
      <p className="label">Difficulty</p>
      <div className="seg">
        {COMPUTER_LEVELS.map((l) => (
          <button key={l.id} data-on={level === l.id} onClick={() => setLevel(l.id)}>
            {l.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-sm text-muted">{COMPUTER_LEVELS.find((l) => l.id === level)?.blurb}</p>
    </div>
  );

  const ColorPicker =
    game === "chess" ? (
      <div>
        <p className="label">Play as</p>
        <div className="seg">
          {[
            ["w", "White"],
            ["random", "Random"],
            ["b", "Black"],
          ].map(([v, l]) => (
            <button key={v} data-on={color === v} onClick={() => setColor(v)}>
              {l}
            </button>
          ))}
        </div>
      </div>
    ) : null;

  const modes: { id: ModeId; title: string; sub: string; icon: string; body: React.ReactNode }[] = [
    {
      id: "computer",
      title: "Play Computer",
      sub: "Four difficulty levels · earns XP",
      icon: "🤖",
      body: (
        <div className="space-y-4">
          {LevelPicker}
          {ColorPicker}
          {game === "cricket" && Settings}
          <button className="btn btn-primary w-full" disabled={busy} onClick={() => start("computer")}>
            Start game
          </button>
        </div>
      ),
    },
    {
      id: "quick",
      title: "Quick Match",
      sub: "Rated · random classmate",
      icon: "⚡",
      body: (
        <div className="space-y-4">
          {Settings}
          {!verified && <p className="text-sm font-semibold text-ember">Verify your college membership to play rated matches.</p>}
          <QuickMatchButton game={game} config={config} label="Find opponent" className="btn btn-primary w-full" locked={!verified} />
        </div>
      ),
    },
    {
      id: "friend",
      title: "Play Friend",
      sub: "Challenge someone from your friends list",
      icon: "🤝",
      body: (
        <div className="space-y-3">
          <p className="text-sm text-muted">Pick a friend and send a challenge. Friendly matches don’t change ratings.</p>
          <Link href="/friends" className="btn btn-primary w-full">
            Choose a friend
          </Link>
        </div>
      ),
    },
    {
      id: "room",
      title: "Private Room",
      sub: "Share a 6-letter code",
      icon: "🔒",
      body: (
        <div className="space-y-4">
          {Settings}
          <button className="btn btn-primary w-full" disabled={busy || !verified} onClick={() => room("create")}>
            Create room
          </button>
          <div className="flex gap-2">
            <input className="input uppercase tracking-[0.3em]" placeholder="CODE" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
            <button className="btn btn-ghost" disabled={busy || code.length < 4 || !verified} onClick={() => room("join")}>
              Join
            </button>
          </div>
          {!verified && <p className="text-sm font-semibold text-ember">Rooms are for verified students of the same college.</p>}
        </div>
      ),
    },
    {
      id: "practice",
      title: "Practice Mode",
      sub: game === "chess" ? "Undo moves and get hints · no XP" : "Warm up against the computer · no XP",
      icon: "🎯",
      body: (
        <div className="space-y-4">
          {LevelPicker}
          {ColorPicker}
          {game === "cricket" && Settings}
          <button className="btn btn-primary w-full" disabled={busy} onClick={() => start("practice")}>
            Start practice
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      {modes.map((m) => (
        <div key={m.id} className={`card transition ${open === m.id ? "border-lime/60" : ""}`}>
          <button className="flex min-h-14 w-full items-center gap-3 text-left" onClick={() => setOpen(open === m.id ? null : m.id)}>
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-panel-2 text-2xl">{m.icon}</span>
            <span className="flex-1">
              <span className="block font-extrabold">{m.title}</span>
              <span className="block text-sm text-muted">{m.sub}</span>
            </span>
            <span className={`text-muted transition ${open === m.id ? "rotate-90" : ""}`}>›</span>
          </button>
          {open === m.id && <div className="rise pt-4">{m.body}</div>}
        </div>
      ))}
      {err && <p className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm font-semibold text-red-300">{err}</p>}
    </div>
  );
}
