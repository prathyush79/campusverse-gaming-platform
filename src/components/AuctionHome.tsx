"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Gavel, Plus, Users, Trophy, Sparkles, RefreshCw, ShieldCheck } from "lucide-react";

type Room = { code: string; name: string; status: string; createdAt: string };

async function request(url: string, init?: RequestInit) {
  const response = await fetch(url, { cache: "no-store", ...init, headers: { "Content-Type": "application/json", ...init?.headers } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

export function AuctionHome() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [name, setName] = useState("Friends Auction");
  const [code, setCode] = useState("");
  const [teamName, setTeamName] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    const data = await request("/api/auction");
    setRooms(data.rooms);
  }, []);

  useEffect(() => { refresh().catch((e) => setError(e.message)); }, [refresh]);

  async function create() {
    setBusy(true); setError("");
    try {
      const room = await request("/api/auction", { method: "POST", body: JSON.stringify({ name }) });
      window.location.href = `/auction/${room.code}`;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create room.");
    } finally { setBusy(false); }
  }

  async function join() {
    setBusy(true); setError("");
    try {
      const roomCode = code.trim().toUpperCase();
      await request(`/api/auction/${roomCode}`, { method: "POST", body: JSON.stringify({ action: "join", teamName }) });
      window.location.href = `/auction/${roomCode}`;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not join room.");
    } finally { setBusy(false); }
  }

  async function handleRefresh() {
    setRefreshing(true); setError("");
    try { await refresh(); } catch (e) { setError(e instanceof Error ? e.message : "Could not refresh."); }
    finally { setRefreshing(false); }
  }

  return (
    <div className="auction-theme rise mx-auto max-w-5xl space-y-6 pb-10">
      <header className="glass-hero !overflow-hidden !p-5 sm:!p-8">
        <div className="hero-orb hero-orb-one" />
        <div className="hero-orb hero-orb-two" />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip !border-violet/40 !text-lavender"><Sparkles className="h-3.5 w-3.5" /> FIASCO ORIGINAL</span>
            <span className="chip">PRIVATE LEAGUES</span>
          </div>
          <div className="mt-6 grid items-end gap-6 md:grid-cols-[1.2fr_.8fr]">
            <div>
              <p className="eyebrow">THE FRIENDS LEAGUE STARTS HERE</p>
              <h1 className="h-display mt-3 text-4xl leading-[.98] sm:text-6xl">BUILD YOUR XI.<br /><span className="text-lavender">RULE THE ROOM.</span></h1>
              <p className="mt-4 max-w-lg text-sm leading-6 text-white/65 sm:text-base">Pick your players, outbid your friends with a ₹120 crore virtual purse, then take your squad straight into hand cricket.</p>
              <div className="mt-6 flex flex-wrap gap-2">
                <span className="chip"><Users className="h-3.5 w-3.5" /> ₹120CR PURSE</span>
                <span className="chip"><Trophy className="h-3.5 w-3.5" /> 11-PLAYER SQUADS</span>
                <span className="chip"><ShieldCheck className="h-3.5 w-3.5" /> PRIVATE ROOMS</span>
              </div>
            </div>
            <div className="hidden md:block">
              <div className="relative mx-auto max-w-xs rounded-[1.75rem] border border-white/10 bg-black/20 p-5 shadow-2xl">
                <div className="flex items-center justify-between"><span className="eyebrow">YOUR FRANCHISE</span><Gavel className="h-5 w-5 text-lavender" /></div>
                <div className="mt-5 flex items-end gap-2"><span className="h-display text-6xl text-white">XI</span><span className="mb-1 text-xs font-bold tracking-widest text-lavender">DRAFT YOUR LEGACY</span></div>
                <div className="mt-5 grid grid-cols-4 gap-2">{Array.from({ length: 11 }, (_, i) => <span key={i} className={`grid aspect-square place-items-center rounded-lg border text-xs font-black ${i < 3 ? "border-violet/40 bg-violet/20 text-lavender" : "border-white/10 bg-white/[.04] text-white/35"}`}>{String(i + 1).padStart(2, "0")}</span>)}</div>
                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs"><span className="text-muted">SQUAD SLOTS</span><b className="text-white">11 / 11</b></div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {error && <p className="notice notice-danger" role="alert">{error}</p>}

      <section className="grid gap-4 md:grid-cols-2">
        <div className="card space-y-4 !p-5 sm:!p-6">
          <div className="flex items-start justify-between gap-3">
            <div><span className="chip !border-violet/30 !text-lavender">HOST A LEAGUE</span><h2 className="h-display mt-3 text-2xl">Create auction</h2></div>
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-violet/15 text-lavender"><Plus className="h-5 w-5" /></div>
          </div>
          <p className="text-sm leading-6 text-muted">Start a private room, share the invite code and bring your friends into the bidding war.</p>
          <div className="space-y-2">
            <label className="label" htmlFor="auction-name">League name</label>
            <input id="auction-name" className="input" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Weekend Premier League" />
          </div>
          <button className="btn btn-primary w-full" disabled={busy || !name.trim()} onClick={create}>{busy ? "Creating room…" : "Create private auction"} <ArrowRight className="h-4 w-4" /></button>
        </div>

        <div className="card space-y-4 !p-5 sm:!p-6">
          <div className="flex items-start justify-between gap-3">
            <div><span className="chip">JOIN YOUR FRIENDS</span><h2 className="h-display mt-3 text-2xl">Enter a room</h2></div>
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-white/[.06] text-white/75"><Users className="h-5 w-5" /></div>
          </div>
          <p className="text-sm leading-6 text-muted">Got an invite code? Join the league and create your own team identity.</p>
          <div className="space-y-2">
            <label className="label" htmlFor="auction-code">Invite code</label>
            <input id="auction-code" className="input uppercase tracking-[.24em] placeholder:tracking-normal" maxLength={8} placeholder="ENTER CODE" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
          </div>
          <div className="space-y-2">
            <label className="label" htmlFor="team-name">Your team name</label>
            <input id="team-name" className="input" maxLength={24} placeholder="e.g. Night Riders XI" value={teamName} onChange={(e) => setTeamName(e.target.value)} />
          </div>
          <button className="btn btn-ghost w-full" disabled={busy || code.trim().length < 6} onClick={join}>Join private room <ArrowRight className="h-4 w-4" /></button>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div><p className="eyebrow">PICK UP WHERE YOU LEFT OFF</p><h2 className="h-display mt-1 text-2xl sm:text-3xl">Your leagues</h2></div>
          <button className="btn btn-ghost btn-sm" onClick={handleRefresh} disabled={refreshing}><RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh</button>
        </div>
        {rooms.length === 0 ? (
          <div className="card-spotlight flex flex-col items-center px-5 py-9 text-center">
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-violet/15 text-lavender"><Gavel className="h-6 w-6" /></div>
            <h3 className="mt-4 font-black">Your first league is waiting</h3>
            <p className="mt-1 max-w-sm text-sm leading-6 text-muted">Create a room or join one with an invite code. Your active and completed auctions will show up here.</p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {rooms.map((room) => (
              <Link key={room.code} href={`/auction/${room.code}`} className="group card flex items-center gap-3 transition duration-200 hover:-translate-y-0.5 hover:border-violet/50">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet/15 text-lavender"><Gavel className="h-5 w-5" /></div>
                <div className="min-w-0 flex-1"><p className="truncate font-black">{room.name}</p><p className="mt-1 text-[11px] font-bold tracking-wider text-muted">ROOM {room.code}</p></div>
                <span className="chip">{room.status.toUpperCase()}</span><ArrowRight className="h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-1 group-hover:text-lavender" />
              </Link>
            ))}
          </div>
        )}
      </section>

      <div className="flex items-start gap-2 rounded-xl border border-white/[.07] bg-white/[.025] px-4 py-3 text-xs leading-5 text-muted">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-lavender" />
        <p>The ₹120 crore purse is virtual and only used for team-building. No deposits, entry fees or cash prizes. Each participant manages one team.</p>
      </div>
    </div>
  );
}
