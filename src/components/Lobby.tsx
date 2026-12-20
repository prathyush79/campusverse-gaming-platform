"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client/api";
import { COMPUTER_LEVELS, CRICKET_OVERS, TIME_CONTROLS } from "@/lib/constants";
import { QuickMatchButton } from "@/components/QuickMatchButton";
import { GuestCricket } from "@/components/GuestCricket";

type ModeId = "computer" | "quick" | "friend" | "room" | "practice";

export function Lobby({ game, verified, authenticated }: { game: "chess" | "cricket"; verified: boolean; authenticated: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState<ModeId>(game === "cricket" && !authenticated ? "practice" : "computer");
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
      const r = kind === "create"
        ? await api<{ id: string }>("/api/matches", "POST", { game, mode: "room", config })
        : await api<{ id: string }>("/api/matches/join", "POST", { code });
      router.push(`/match/${r.id}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  const Settings = game === "chess" ? (
    <div>
      <p className="label">Time control</p>
      <div className="seg" role="group" aria-label="Time control">
        {TIME_CONTROLS.map((t) => <button type="button" key={t.id} data-on={time === t.id} aria-pressed={time === t.id} onClick={() => setTime(t.id)}>{t.id}</button>)}
      </div>
    </div>
  ) : (
    <div>
      <p className="label">Overs</p>
      <div className="seg" role="group" aria-label="Overs">
        {CRICKET_OVERS.map((o) => <button type="button" key={o} data-on={overs === o} aria-pressed={overs === o} onClick={() => setOvers(o)}>{o}</button>)}
      </div>
    </div>
  );

  const LevelPicker = (
    <div>
      <p className="label">Computer difficulty</p>
      <div className="seg flex-wrap" role="group" aria-label="Computer difficulty">
        {COMPUTER_LEVELS.map((l) => <button type="button" key={l.id} data-on={level === l.id} aria-pressed={level === l.id} onClick={() => setLevel(l.id)}>{l.label}</button>)}
      </div>
      <p className="mt-2 text-sm text-muted">{COMPUTER_LEVELS.find((l) => l.id === level)?.blurb}</p>
    </div>
  );

  const ColorPicker = game === "chess" ? (
    <div>
      <p className="label">Play as</p>
      <div className="seg" role="group" aria-label="Choose your chess color">
        {[["w", "White"], ["random", "Random"], ["b", "Black"]].map(([v, l]) => <button type="button" key={v} data-on={color === v} aria-pressed={color === v} onClick={() => setColor(v)}>{l}</button>)}
      </div>
    </div>
  ) : null;

  const accountPrompt = (
    <div className="rounded-2xl border border-violet/30 bg-violet/10 p-4">
      <p className="font-bold">Sign in to play this mode</p>
      <p className="mt-1 text-sm leading-relaxed text-muted">Your guest practice stays available. Create an account or log in to challenge other players and save your progress.</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Link href="/login" className="btn btn-primary w-full">Log in</Link>
        <Link href="/register" className="btn btn-ghost w-full">Register</Link>
      </div>
    </div>
  );

  const verifiedPrompt = (
    <div className="rounded-2xl border border-blue-400/25 bg-blue-400/10 p-4">
      <p className="font-bold">College verification required</p>
      <p className="mt-1 text-sm leading-relaxed text-muted">Verify your campus membership in your profile to unlock rated matchmaking and private rooms.</p>
      <Link href="/profile" className="btn btn-ghost mt-3 w-full">Open profile</Link>
    </div>
  );

  const modes: { id: ModeId; title: string; sub: string; icon: string; body: React.ReactNode }[] = [
    {
      id: "computer", title: "Play Computer", sub: "Choose a difficulty and play at your pace", icon: "♟",
      body: game === "cricket" && !authenticated ? accountPrompt : (
        <div className="lobby-settings space-y-4">
          {LevelPicker}{ColorPicker}{game === "cricket" && Settings}
          <button type="button" className="btn btn-primary w-full" disabled={busy} onClick={() => start("computer")}>{busy ? "Starting…" : "Start game"}</button>
        </div>
      ),
    },
    {
      id: "quick", title: "Quick Match", sub: "Find a campus opponent for a rated match", icon: "↯",
      body: !authenticated ? accountPrompt : !verified ? verifiedPrompt : (
        <div className="space-y-4">{Settings}<QuickMatchButton game={game} config={config} label="Find opponent" className="btn btn-primary w-full" /></div>
      ),
    },
    {
      id: "friend", title: "Play Friend", sub: "Send a direct challenge to a friend", icon: "⇄",
      body: !authenticated ? accountPrompt : (
        <div className="space-y-3">
          <p className="text-sm leading-relaxed text-muted">Choose someone from your friends list. Friendly games do not change ratings.</p>
          <Link href="/friends" className="btn btn-primary w-full">Choose a friend</Link>
        </div>
      ),
    },
    {
      id: "room", title: "Private Room", sub: "Create a room or join with a code", icon: "⌑",
      body: !authenticated ? accountPrompt : !verified ? verifiedPrompt : (
        <div className="space-y-4">
          {Settings}
          <button type="button" className="btn btn-primary w-full" disabled={busy} onClick={() => room("create")}>{busy ? "Creating room…" : "Create private room"}</button>
          <div className="flex gap-2">
            <label className="sr-only" htmlFor={`${game}-room-code`}>Room code</label>
            <input id={`${game}-room-code`} className="input uppercase tracking-[0.3em]" placeholder="ROOM CODE" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
            <button type="button" className="btn btn-ghost" disabled={busy || code.length < 4} onClick={() => room("join")}>Join</button>
          </div>
        </div>
      ),
    },
    {
      id: "practice", title: "Practice Mode", sub: game === "chess" ? "Explore moves and learn without pressure" : "Play a relaxed local game, even as a guest", icon: "◎",
      body: game === "cricket" && !authenticated ? <GuestCricket /> : (
        <div className="space-y-4">
          {LevelPicker}{ColorPicker}{game === "cricket" && Settings}
          <button type="button" className="btn btn-primary w-full" disabled={busy} onClick={() => start("practice")}>{busy ? "Starting…" : "Start practice"}</button>
        </div>
      ),
    },
  ];

  return (
    <section className="lobby-shell space-y-3" aria-label={`${game === "chess" ? "Chess" : "Hand Cricket"} game modes`}>
      <div className="mb-4 flex items-end justify-between gap-3 px-1">
        <div><p className="eyebrow">SELECT YOUR MODE</p><p className="mt-1 text-sm text-muted">Pick your way into the game.</p></div>
        <span className="chip">{authenticated ? "PLAYER" : "GUEST"}</span>
      </div>
      {modes.map((m) => {
        const selected = open === m.id;
        return (
          <article key={m.id} className={`game-mode-card glass-panel transition duration-200 ${selected ? "border-violet/40 bg-violet/5 shadow-[0_0_28px_rgba(99,102,241,0.08)]" : "hover:border-white/20"}`}>
            <button type="button" className="flex min-h-16 w-full items-center gap-3 text-left sm:gap-4" aria-expanded={selected} onClick={() => setOpen(selected ? ("practice" as ModeId) : m.id)}>
              <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl border text-2xl font-black ${selected ? "border-violet/35 bg-violet/15 text-violet" : "border-white/10 bg-white/5 text-white/80"}`} aria-hidden="true">{m.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold">{m.title}</span>
                <span className="block text-sm leading-relaxed text-muted">{m.sub}</span>
              </span>
              <span className={`text-xl text-muted transition-transform ${selected ? "rotate-90 text-violet" : ""}`} aria-hidden="true">›</span>
            </button>
            {selected && <div className="rise border-t border-white/10 pt-4">{m.body}</div>}
          </article>
        );
      })}
      {err && <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm font-semibold text-red-300">{err}</p>}
    </section>
  );
}
