"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Gavel, Plus, Users } from "lucide-react";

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
  const [error, setError] = useState("");
  const refresh = useCallback(async () => { const data = await request("/api/auction"); setRooms(data.rooms); }, []);
  useEffect(() => { refresh().catch((e) => setError(e.message)); }, [refresh]);
  async function create() {
    setBusy(true); setError("");
    try { const room = await request("/api/auction", { method: "POST", body: JSON.stringify({ name }) }); window.location.href = `/auction/${room.code}`; }
    catch (e) { setError(e instanceof Error ? e.message : "Could not create room."); } finally { setBusy(false); }
  }
  async function join() {
    setBusy(true); setError("");
    try { await request(`/api/auction/${code.trim().toUpperCase()}`, { method: "POST", body: JSON.stringify({ action: "join", teamName }) }); window.location.href = `/auction/${code.trim().toUpperCase()}`; }
    catch (e) { setError(e instanceof Error ? e.message : "Could not join room."); } finally { setBusy(false); }
  }
  return <div className="rise space-y-6 pb-8">
    <header className="glass-hero !p-5 sm:!p-7">
      <p className="eyebrow flex items-center gap-2"><Gavel className="h-4 w-4"/> FIASCO ORIGINAL</p>
      <h1 className="h-display mt-3 text-4xl sm:text-5xl">PLAYER<br/><span className="text-lavender">AUCTION.</span></h1>
      <p className="mt-3 max-w-md text-sm leading-6 text-white/65">Build your franchise. Outbid your friends. Own the squad.</p>
      <div className="mt-5 flex flex-wrap gap-2 text-xs font-bold"><span className="chip">PRIVATE ROOMS</span><span className="chip">VIRTUAL CREDITS</span><span className="chip">CLASSIC FORMAT</span></div>
    </header>
    {error && <p className="notice notice-danger">{error}</p>}
    <section className="grid gap-3 sm:grid-cols-2">
      <div className="card space-y-3">
        <div className="flex items-center gap-2"><Plus className="h-5 w-5 text-lavender"/><h2 className="font-black">Create auction</h2></div>
        <p className="text-sm text-muted">Start a private room and invite your friends with a code.</p>
        <label className="label" htmlFor="auction-name">Room name</label>
        <input id="auction-name" className="input" maxLength={40} value={name} onChange={(e)=>setName(e.target.value)} />
        <button className="btn btn-primary w-full" disabled={busy} onClick={create}>{busy?"Please wait":"Create private room"} <ArrowRight className="h-4 w-4"/></button>
      </div>
      <div className="card space-y-3">
        <div className="flex items-center gap-2"><Users className="h-5 w-5 text-lavender"/><h2 className="font-black">Join friends</h2></div>
        <p className="text-sm text-muted">Enter the private invitation code shared by the host.</p>
        <label className="label" htmlFor="auction-code">Room code</label>
        <input id="auction-code" className="input uppercase tracking-[.2em]" maxLength={8} placeholder="AB12CD34" value={code} onChange={(e)=>setCode(e.target.value.toUpperCase())}/>
        <label className="label" htmlFor="team-name">Your team name</label>
        <input id="team-name" className="input" maxLength={24} placeholder="e.g. Night Riders XI" value={teamName} onChange={(e)=>setTeamName(e.target.value)}/>
        <button className="btn btn-ghost w-full" disabled={busy || code.trim().length<6} onClick={join}>Join private room <ArrowRight className="h-4 w-4"/></button>
      </div>
    </section>
    <section className="space-y-3">
      <div className="flex items-center justify-between"><h2 className="h-display text-2xl">Your auctions</h2><button className="text-xs font-bold text-lavender" onClick={()=>refresh().catch(e=>setError(e.message))}>Refresh</button></div>
      {rooms.length===0?<div className="card text-sm text-muted">Your joined auctions will appear here.</div>:rooms.map((room)=><Link key={room.code} href={`/auction/${room.code}`} className="card flex items-center gap-3 transition hover:border-violet/50"><div className="grid h-11 w-11 place-items-center rounded-xl bg-violet/15 text-lavender"><Gavel className="h-5 w-5"/></div><div className="min-w-0 flex-1"><p className="truncate font-black">{room.name}</p><p className="text-xs text-muted">ROOM {room.code} · {room.status.toUpperCase()}</p></div><ArrowRight className="h-4 w-4 text-muted"/></Link>)}
    </section>
    <p className="text-xs leading-5 text-muted">Virtual credits only. No deposits, entry fees or cash prizes. Each participant manages one team.</p>
  </div>;
}
