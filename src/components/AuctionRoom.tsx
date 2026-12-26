"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, BadgeCheck, Clock3, Crown, Gavel, Medal, ShieldCheck, Sparkles, Trophy, Users, Wallet, Zap, Volume2, VolumeX } from "lucide-react";

type Player = { id: string; name: string; country: string; role: string; basePrice: number };
type SquadPick = { playerId: string; price: number };
type Member = { id: string; userId: string; displayName: string; teamName: string; teamColor: string; budgetRemaining: number; squad: SquadPick[] };
type RoomData = {
  code: string; name: string; status: string; hostId: string; isHost: boolean;
  settings: { budget: number; squadSize: number; increment: number; timerSeconds: number };
  state: { lotIndex: number; currentBid: number; currentBidderMemberId: string | null; endsAt: number | null; pausedAt?: number | null; pausedRemainingMs?: number | null; playerIds: string[]; soldPlayerIds: string[]; unsoldPlayerIds: string[] };
  currentPlayer: Player | null; members: Member[]; myMemberId: string;
  bids: { amount: number; playerId: string; teamName: string; teamColor: string; createdAt: string }[]; players: Player[];
};

async function call(url: string, init?: RequestInit) {
  const response = await fetch(url, { cache: "no-store", ...init, headers: { "Content-Type": "application/json", ...init?.headers } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed.");
  return data;
}

function money(value: number, budget: number) { const crores = value / (budget / 120); return `₹${Number(crores.toFixed(2)).toString()}cr`; }

const TEAM_COLORS = ["#ff7968", "#55c7a5", "#78a9ff", "#d6a6ff", "#f0bd62", "#68d4df", "#f18ab3", "#b4d77a"];
function teamColor(name: string) {
  let hash = 0; for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0;
  return TEAM_COLORS[Math.abs(hash) % TEAM_COLORS.length];
}

function roleCount(member: Member, players: Player[], role: string) {
  return member.squad.filter((pick) => (players.find((player) => player.id === pick.playerId)?.role || "").toLowerCase().includes(role)).length;
}

export function AuctionRoom({ code }: { code: string }) {
  const router = useRouter();
  const [overs, setOvers] = useState(2);
  const [data, setData] = useState<RoomData | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [bidMessage, setBidMessage] = useState("");
  const [now, setNow] = useState(Date.now());
  const [bidIncrement, setBidIncrement] = useState(1);
  const [soundOn, setSoundOn] = useState(false);
  const [lotTab, setLotTab] = useState<"upcoming" | "sold" | "unsold">("upcoming");
  const [lotSearch, setLotSearch] = useState("");
  const [expandedTeamId, setExpandedTeamId] = useState<string | null>(null);
  const [colorBusy, setColorBusy] = useState(false);
  const [teamDrawerOpen, setTeamDrawerOpen] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const refreshInFlightRef = useRef(false);
  const lastBidRef = useRef<number | null>(null);
  const lastSoldRef = useRef<number | null>(null);
  const lastUnsoldRef = useRef<number | null>(null);
  const lastSecondRef = useRef<number | null>(null);
  function playSound(kind: "bid" | "tick" | "sold" | "unsold") {
    if (!soundOn || typeof window === "undefined") return;
    const AudioCtor = window.AudioContext;
    if (!AudioCtor) return;
    const ctx = audioRef.current ?? new AudioCtor(); audioRef.current = ctx;
    if (ctx.state === "suspended") void ctx.resume();
    const notes = kind === "sold" ? [660, 880, 1100] : kind === "unsold" ? [280, 210] : kind === "bid" ? [520, 740] : [440];
    notes.forEach((frequency, index) => {
      const oscillator = ctx.createOscillator(); const gain = ctx.createGain();
      oscillator.type = kind === "tick" ? "sine" : "triangle"; oscillator.frequency.value = frequency;
      const start = ctx.currentTime + index * (kind === "sold" ? .11 : .055);
      gain.gain.setValueAtTime(.0001, start); gain.gain.exponentialRampToValueAtTime(kind === "tick" ? .035 : .075, start + .012); gain.gain.exponentialRampToValueAtTime(.0001, start + (kind === "sold" ? .22 : .14));
      oscillator.connect(gain); gain.connect(ctx.destination); oscillator.start(start); oscillator.stop(start + .24);
    });
  }
  function toggleSound() {
    if (!soundOn && typeof window !== "undefined" && window.AudioContext) { audioRef.current ??= new window.AudioContext(); void audioRef.current.resume(); }
    setSoundOn((value) => !value);
  }
  const refresh = useCallback(async () => {
    // A slow response must not overlap with the next polling tick.
    if (refreshInFlightRef.current) return;
    refreshInFlightRef.current = true;
    try { setData(await call("/api/auction/" + code)); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not load auction."); }
    finally { refreshInFlightRef.current = false; }
  }, [code]);

  const sortedMembers = useMemo(() => [...(data?.members ?? [])].sort((a, b) => b.squad.length - a.squad.length || b.budgetRemaining - a.budgetRemaining), [data?.members]);
  const trackedLots = useMemo(() => {
    if (!data) return [] as { player: Player; status: "upcoming" | "sold" | "unsold" }[];
    const sold = new Set(data.state.soldPlayerIds ?? []); const unsold = new Set(data.state.unsoldPlayerIds ?? []);
    return (data.state.playerIds ?? []).map((id, index) => ({ player: data.players.find((item) => item.id === id), status: sold.has(id) ? "sold" as const : unsold.has(id) ? "unsold" as const : index > data.state.lotIndex ? "upcoming" as const : "upcoming" as const })).filter((item): item is { player: Player; status: "upcoming" | "sold" | "unsold" } => Boolean(item.player));
  }, [data]);
  const visibleLots = trackedLots.filter((item) => item.status === lotTab && (item.player.name.toLowerCase().includes(lotSearch.toLowerCase()) || item.player.role.toLowerCase().includes(lotSearch.toLowerCase())));
  const liveRemaining = data?.state?.pausedAt ? Math.max(0, Math.ceil((data.state.pausedRemainingMs ?? 0) / 1000)) : data?.state?.endsAt ? Math.max(0, Math.ceil((data.state.endsAt - now) / 1000)) : 0;
  useEffect(() => {
    const bid = data?.state?.currentBid ?? 0; const sold = data?.state?.soldPlayerIds?.length ?? 0; const unsold = data?.state?.unsoldPlayerIds?.length ?? 0;
    if (lastBidRef.current !== null && bid !== lastBidRef.current && bid > 0) playSound("bid");
    if (lastSoldRef.current !== null && sold !== lastSoldRef.current) playSound("sold");
    if (lastUnsoldRef.current !== null && unsold !== lastUnsoldRef.current) playSound("unsold");
    if (lastSecondRef.current !== null && liveRemaining !== lastSecondRef.current && liveRemaining > 0 && liveRemaining <= 5) playSound("tick");
    lastBidRef.current = bid; lastSoldRef.current = sold; lastUnsoldRef.current = unsold; lastSecondRef.current = liveRemaining;
  }, [data?.state?.currentBid, data?.state?.soldPlayerIds?.length, data?.state?.unsoldPlayerIds?.length, liveRemaining, soundOn]);

  useEffect(() => {
    refresh();
    const poll = setInterval(refresh, 1500);
    const clock = setInterval(() => setNow(Date.now()), 250);
    return () => { clearInterval(poll); clearInterval(clock); };
  }, [refresh]);

  async function action(actionName: string, increment?: number) {
    setBusy(true); setError("");
    if (actionName === "bid") {
      // Show the bid immediately so the auction feels responsive while the
      // server validates it. A failed bid is rolled back by the refresh below.
      setData((previous) => {
        if (!previous?.currentPlayer) return previous;
        const me = previous.members.find((member) => member.id === previous.myMemberId);
        if (!me) return previous;
        const amount = previous.state.currentBid === 0
          ? previous.currentPlayer.basePrice
          : previous.state.currentBid + (increment ?? 1);
        return {
          ...previous,
          state: {
            ...previous.state,
            currentBid: amount,
            currentBidderMemberId: me.id,
            endsAt: Date.now() + 10_000,
          },
          bids: [{
            amount,
            playerId: previous.currentPlayer.id,
            teamName: me.teamName,
            teamColor: me.teamColor,
            createdAt: new Date().toISOString(),
          }, ...previous.bids],
        };
      });
    }
    try {
      const result = await call("/api/auction/" + code, { method: "POST", body: JSON.stringify({ action: actionName, increment }) });
      await refresh();
      if (actionName === "bid") {
        setBidMessage("BID CONFIRMED · " + money(result.amount, data?.settings.budget ?? 120));
        window.setTimeout(() => setBidMessage(""), 2200);
      }
    } catch (e) {
      if (actionName === "bid") await refresh();
      setError(e instanceof Error ? e.message : "Action failed.");
    } finally { setBusy(false); }
  }

  async function playSquad(opponentMemberId: string) {
    setBusy(true); setError("");
    try {
      const result = await call("/api/auction/" + code, { method: "POST", body: JSON.stringify({ action: "play", opponentMemberId, overs }) });
      router.push("/match/" + result.matchId);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not start match."); }
    finally { setBusy(false); }
  }

  if (error && !data) return <div className="space-y-4"><Link href="/auction" className="btn btn-ghost btn-sm"><ArrowLeft className="h-4 w-4" /> Auctions</Link><p className="notice notice-danger">{error}</p></div>;
  if (!data) return <div className="card animate-pulse">Preparing the auction arena…</div>;

  const state = data.state;
  const player = data.currentPlayer;
  const isPaused = Boolean(state.pausedAt);
  const remaining = isPaused ? Math.max(0, Math.ceil((state.pausedRemainingMs ?? 0) / 1000)) : state.endsAt ? Math.max(0, Math.ceil((state.endsAt - now) / 1000)) : 0;
  const leader = data.members.find((member) => member.id === state.currentBidderMemberId);
  const mine = data.members.find((member) => member.id === data.myMemberId);
  const storedIncrement = Math.max(1, Math.round(bidIncrement * data.settings.budget / 120));
  const nextBid = state.currentBid === 0 ? (player?.basePrice ?? 2) : state.currentBid + storedIncrement;
  const soldCount = state.soldPlayerIds?.length ?? 0;
  const totalLots = state.playerIds?.length ?? data.players.length;
  const progress = totalLots ? Math.min(100, (state.lotIndex / totalLots) * 100) : 0;
  return (
    <div className="auction-theme rise mx-auto max-w-6xl space-y-5 pb-10" onTouchStart={(event) => { touchStartX.current = event.touches[0]?.clientX ?? null; }} onTouchEnd={(event) => { const start = touchStartX.current; const end = event.changedTouches[0]?.clientX; touchStartX.current = null; if (start == null || end == null) return; const delta = end - start; if (!teamDrawerOpen && start > window.innerWidth - 44 && delta < -65) setTeamDrawerOpen(true); else if (teamDrawerOpen && delta > 70) setTeamDrawerOpen(false); }}>
      <div className="flex items-center justify-between gap-3">
        <Link href="/auction" className="btn btn-ghost btn-sm"><ArrowLeft className="h-4 w-4" /> Leagues</Link>
        <div className="flex items-center gap-2"><button type="button" onClick={toggleSound} className="chip !px-3 !py-2" aria-label={soundOn ? "Mute auction sounds" : "Enable auction sounds"}>{soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}{soundOn ? "SOUND ON" : "SOUND OFF"}</button><span className="chip"><ShieldCheck className="h-3.5 w-3.5" /> PRIVATE ROOM · {code}</span></div>
      </div>

      <header className="glass-hero !overflow-hidden !p-5 sm:!p-7">
        <div className="hero-orb hero-orb-one" /><div className="hero-orb hero-orb-two" /><div className="hero-grid" />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><span className="chip !border-violet/40 !text-lavender"><Sparkles className="h-3.5 w-3.5" /> FIASCO LIVE AUCTION</span><span className="chip">{data.status.toUpperCase()}</span></div>
            <p className="eyebrow mt-5">THE PRIVATE CRICKET LEAGUE</p>
            <h1 className="h-display mt-2 text-3xl sm:text-5xl">{data.name}</h1>
            <p className="mt-3 max-w-xl text-sm text-white/60">Scout smart. Bid bold. Build a squad worth remembering.</p>
          </div>
          <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-black/20 p-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-violet/20 text-lavender"><Users className="h-5 w-5" /></div>
            <div><p className="text-2xl font-black leading-none">{data.members.length}<span className="text-sm text-white/40">/8</span></p><p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-muted">Managers</p></div>
            <button className="ml-2 rounded-lg border border-white/10 px-3 py-2 text-[10px] font-black tracking-wider text-lavender hover:bg-white/5" onClick={() => navigator.clipboard?.writeText(code)}>COPY CODE</button>
          </div>
        </div>
        {data.status === "live" && <div className="relative mt-6"><div className="mb-2 flex justify-between text-[10px] font-black uppercase tracking-widest text-white/50"><span>Auction progress</span><span>{state.lotIndex} / {totalLots} lots · {soldCount} sold</span></div><div className="h-1.5 overflow-hidden rounded-full bg-black/30"><div className="progress-violet h-full rounded-full transition-all duration-500" style={{ width: progress + "%" }} /></div></div>}
      </header>

      {error && <p className="notice notice-danger" role="alert">{error}</p>}

      {data.status === "waiting" ? (
        <section className="grid gap-4 lg:grid-cols-[1fr_.8fr]">
          <div className="card-spotlight space-y-5">
            <div><p className="eyebrow">PRE-MATCH LOBBY</p><h2 className="h-display mt-2 text-3xl">Managers, assemble.</h2><p className="mt-2 text-sm text-muted">Share the room code. Once everyone is in, the host can launch the player auction.</p></div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{data.members.map((member) => { const accent = member.teamColor || teamColor(member.teamName); return <div key={member.id} className="rounded-2xl border border-white/10 bg-black/15 p-3"><div className="flex items-center justify-between"><span className="grid h-9 w-9 place-items-center rounded-xl text-sm font-black" style={{ backgroundColor: `${accent}25`, color: accent, border: `1px solid ${accent}66` }}>{member.teamName.slice(0, 1).toUpperCase()}</span>{member.userId === data.hostId && <Crown className="h-4 w-4 text-amber-300" />}</div><p className="mt-3 truncate text-sm font-black">{member.teamName}</p><p className="mt-1 truncate text-xs text-muted">{member.displayName}{member.userId === data.hostId ? " · HOST" : ""}</p><p className="mt-3 text-xs font-bold" style={{ color: accent }}>{money(member.budgetRemaining, data.settings.budget)} purse</p>{member.id === data.myMemberId && <div className="mt-3 border-t border-white/10 pt-3"><p className="mb-2 text-[9px] font-black uppercase tracking-widest text-muted">Choose your team colour</p><div className="flex flex-wrap gap-1.5">{TEAM_COLORS.map((color) => <button key={color} type="button" aria-label={color} aria-pressed={accent.toLowerCase() === color} disabled={colorBusy} onClick={async () => { setColorBusy(true); try { await call("/api/auction/" + code, { method: "POST", body: JSON.stringify({ action: "team-color", color }) }); await refresh(); } catch (e) { setError(e instanceof Error ? e.message : "Could not update team colour."); } finally { setColorBusy(false); } }} className="h-6 w-6 rounded-full border-2 transition-transform hover:scale-110 disabled:opacity-50" style={{ backgroundColor: color, borderColor: accent.toLowerCase() === color ? "#fff" : color, boxShadow: accent.toLowerCase() === color ? "0 0 0 2px #ffffff40" : "none" }} />)}</div></div>}</div>; })}</div>
            {data.isHost && <button className="btn btn-primary w-full !min-h-14" disabled={busy || data.members.length < 2} onClick={() => action("start")}>Launch the auction <Gavel className="h-4 w-4" /></button>}
            {!data.isHost && <p className="rounded-xl border border-white/10 bg-white/[.03] p-3 text-sm text-muted">You’re in. Waiting for the host to start the auction.</p>}
          </div>
          <div className="card flex flex-col gap-4">
            <div><div className="flex items-center gap-2"><Trophy className="h-5 w-5 text-lavender" /><p className="font-black">Auction preview</p><span className="chip ml-auto">{data.players.length} players</span></div><p className="mt-1 text-xs text-muted">The player pool that will be called when the host launches the auction.</p></div>
            <div className="max-h-72 space-y-1 overflow-y-auto pr-1">{data.players.map((item,index) => <div key={item.id} className="flex items-center gap-3 rounded-lg bg-black/20 px-3 py-2"><span className="w-6 text-[10px] font-black text-muted">{String(index+1).padStart(2,"0")}</span><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold">{item.name}</p><p className="text-[9px] uppercase tracking-wider text-muted">{item.country} · {item.role}</p></div><b className="text-[10px] text-lavender">{money(item.basePrice,data.settings.budget)}</b></div>)}</div>
            <div className="border-t border-white/10 pt-3"><p className="text-[10px] font-black uppercase tracking-widest text-muted">League rules</p><div className="mt-3 space-y-2">{[["Starting purse",money(data.settings.budget,data.settings.budget)],["Squad target",data.settings.squadSize+" players"],["Managers","2–8 teams"],["Bid timer","10 seconds"]].map(([label,value])=><div key={label} className="flex justify-between text-xs"><span className="text-muted">{label}</span><b>{value}</b></div>)}</div></div>
            <p className="text-[10px] leading-5 text-muted">Virtual in-game purse only. No deposits, entry fees or cash prizes.</p>
          </div>
        </section>
      ) : data.status === "completed" ? (
        <section className="space-y-5">
          <div className="card-spotlight overflow-hidden text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-violet/20 text-lavender"><Trophy className="h-7 w-7" /></div>
            <p className="eyebrow mt-4">THE HAMMER HAS FALLEN</p><h2 className="h-display mt-2 text-4xl sm:text-5xl">Squads locked.</h2>
            <p className="mx-auto mt-3 max-w-lg text-sm text-muted">The auction is complete. Check the final team builds, compare your rivals and take your XI into Full Squad hand cricket.</p>
            <div className="mx-auto mt-5 max-w-xs"><p className="label">MATCH LENGTH</p><div className="seg">{[1, 2, 3, 5].map((value) => <button type="button" key={value} data-on={overs === value} aria-pressed={overs === value} onClick={() => setOvers(value)}>{value} ov</button>)}</div></div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">{sortedMembers.map((member, index) => {
            const totalSpent = member.squad.reduce((sum, pick) => sum + pick.price, 0);
            const isMine = member.id === data.myMemberId;
            return <article key={member.id} className={"card space-y-4 " + (isMine ? "!border-violet/50" : "")}>
              <div className="flex items-start justify-between gap-3"><div className="flex items-center gap-3"><div className="grid h-11 w-11 place-items-center rounded-xl text-lg font-black" style={{ backgroundColor: `${member.teamColor || teamColor(member.teamName)}25`, color: member.teamColor || teamColor(member.teamName), border: `1px solid ${(member.teamColor || teamColor(member.teamName))}66` }}>{index === 0 ? <Crown className="h-5 w-5" /> : member.teamName.slice(0, 1).toUpperCase()}</div><div><p className="font-black">{member.teamName}</p><p className="text-xs text-muted">{member.displayName}{isMine ? " · YOUR TEAM" : ""}</p></div></div><span className="chip">{member.squad.length}/11</span></div>
              <div className="grid grid-cols-3 gap-2"><div className="rounded-xl bg-black/20 p-2"><p className="text-[10px] uppercase text-muted">Spent</p><b className="text-sm">{money(totalSpent, data.settings.budget)}</b></div><div className="rounded-xl bg-black/20 p-2"><p className="text-[10px] uppercase text-muted">Purse left</p><b className="text-sm text-lavender">{money(member.budgetRemaining, data.settings.budget)}</b></div><div className="rounded-xl bg-black/20 p-2"><p className="text-[10px] uppercase text-muted">Avg. price</p><b className="text-sm">{member.squad.length ? Math.round(totalSpent / member.squad.length) : 0}</b></div></div>
              <div className="grid grid-cols-4 gap-2">{member.squad.map((pick, slot) => { const picked = data.players.find((item) => item.id === pick.playerId); return <div key={pick.playerId} className="min-w-0 rounded-xl border border-white/[.07] bg-black/15 p-2"><p className="text-[9px] font-black text-lavender">#{slot + 1}</p><p className="mt-1 truncate text-[10px] font-bold">{picked?.name ?? "Player"}</p><p className="mt-1 text-[9px] text-muted">{money(pick.price, data.settings.budget)}</p></div>; })}</div>
              <div className="flex flex-wrap gap-2 text-[10px] text-muted"><span>BAT {roleCount(member, data.players, "bat")}</span><span>·</span><span>BOWL {roleCount(member, data.players, "bowl")}</span><span>·</span><span>ALL-ROUND {roleCount(member, data.players, "all")}</span><span>·</span><span>WK {roleCount(member, data.players, "wicket")}</span></div>
              {isMine ? <span className="chip w-fit"><BadgeCheck className="h-3.5 w-3.5" /> YOUR FRANCHISE</span> : <button className="btn btn-primary w-full" disabled={busy || mine?.squad.length !== 11 || member.squad.length !== 11} onClick={() => playSquad(member.id)}>Challenge {member.teamName} <ArrowUpRight className="h-4 w-4" /></button>}
            </article>;
          })}</div>
        </section>
      ) : (
        <section className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,.8fr)]">
          <div className="space-y-4">
            <div className="card-spotlight relative overflow-hidden !p-4 sm:!p-6">
              <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-violet/15 blur-3xl" />
              <div className="relative flex flex-wrap items-center justify-between gap-2"><span className="chip !border-violet/40 !text-lavender"><span className="pulse-dot">●</span> LIVE LOT {state.lotIndex + 1}</span><span className="text-[10px] font-black uppercase tracking-[.2em] text-white/40">PLAYER AUCTION</span></div>
              {isPaused && <div role="status" className="relative mt-4 flex items-center gap-3 rounded-xl border border-amber-300/30 bg-amber-300/10 px-4 py-3"><span className="h-2.5 w-2.5 rounded-full bg-amber-300" /><div><p className="text-xs font-black tracking-[.18em] text-amber-200">AUCTION PAUSED</p><p className="mt-0.5 text-[11px] text-white/65">Bidding is temporarily disabled · {remaining}s preserved</p></div></div>}
              {data.isHost && <button type="button" className={"relative mt-3 w-full rounded-xl border px-4 py-3 text-sm font-black transition " + (isPaused ? "border-emerald-300/30 bg-emerald-300/10 text-emerald-200" : "border-amber-300/25 bg-amber-300/10 text-amber-100")} disabled={busy} onClick={() => void action(isPaused ? "resume" : "pause")}>{busy ? "PLEASE WAIT…" : isPaused ? "▶  RESUME AUCTION" : "Ⅱ  PAUSE AUCTION"}</button>}
              {player ? <>
                <div className="relative mt-5 grid gap-4 sm:grid-cols-[minmax(0,1fr)_170px] sm:items-end">
                  <div><p className="eyebrow">{player.country} · {player.role}</p><h2 className="h-display mt-3 text-4xl leading-[.98] sm:text-5xl">{player.name}</h2><div className="mt-4 flex flex-wrap gap-2"><span className="chip">BASE {money(player.basePrice, data.settings.budget)}</span><span className="chip">{player.role.toUpperCase()}</span></div></div>
                  <div className="relative grid aspect-square place-items-center overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-[#34465a] via-[#1d2938] to-[#101722]"><span className="h-display text-7xl text-white/20">{player.name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()}</span><img src={`/api/auction/player-image?playerId=${encodeURIComponent(player.id)}`} alt={player.name} className="absolute inset-0 h-full w-full object-cover object-top" loading="lazy" onError={(event) => { event.currentTarget.style.display = "none"; }} /><span className="absolute bottom-3 left-3 right-3 text-center text-[9px] font-black tracking-[.22em] text-white/80 drop-shadow">FIASCO PLAYER CARD</span></div>
                </div>
                <div className="relative mt-6 rounded-2xl border border-violet/25 bg-black/25 p-4 sm:p-5">
                  <div className="flex items-end justify-between gap-3"><div><p className="eyebrow">CURRENT BID</p><p className="h-display mt-1 text-5xl tabular-nums text-lavender sm:text-6xl">{state.currentBid ? money(state.currentBid, data.settings.budget) : "—"}</p></div><div className="text-right"><p className="text-[10px] font-black uppercase tracking-widest text-muted">Time remaining</p><p className={"h-display mt-1 text-4xl tabular-nums transition-colors " + (remaining <= 5 ? "text-danger animate-pulse" : "text-white")}>{remaining}<span className="text-base">s</span></p></div></div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"><div className={"h-full rounded-full transition-[width] duration-300 " + (remaining <= 5 ? "bg-rose-400" : "bg-lavender")} style={{ width: Math.max(0, Math.min(100, remaining * 10)) + "%" }} /></div>
                  {bidMessage && <p role="status" className="mt-3 rounded-lg border border-emerald-300/20 bg-emerald-300/10 px-3 py-2 text-center text-[10px] font-black tracking-widest text-emerald-200 animate-pulse">{bidMessage}</p>}
                  <div className="mt-4 flex items-center justify-between gap-2 rounded-xl bg-white/[.04] px-3 py-2"><div className="flex min-w-0 items-center gap-2"><span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: leader ? (leader.teamColor || teamColor(leader.teamName)) : "#ffffff40", boxShadow: leader ? `0 0 14px ${(leader.teamColor || teamColor(leader.teamName))}88` : "none" }} /><Crown className="h-4 w-4 text-amber-300" /><div className="min-w-0"><p className="text-[9px] font-bold uppercase tracking-widest text-muted">Highest bidder</p><p className="truncate text-sm font-black">{leader?.teamName ?? "Opening bid awaits"}</p><p className="text-[10px] text-muted">{leader ? `${leader.displayName} is leading this player` : "Be the first to bid"}</p></div></div>{leader && <span className="chip" style={{ borderColor: `${leader.teamColor || teamColor(leader.teamName)}88`, color: leader.teamColor || teamColor(leader.teamName) }}>LEADING</span>}</div>
                </div>
                <div className="mt-4 rounded-xl border border-white/10 bg-black/15 p-3"><div className="mb-2 flex items-center justify-between"><span className="text-[10px] font-black uppercase tracking-widest text-muted">Choose your raise</span><span className="text-xs font-black text-lavender">Next bid: {money(nextBid, data.settings.budget)}</span></div><div className="grid grid-cols-3 gap-2">{[1, 2, 5].map((step) => <button type="button" key={step} data-on={bidIncrement === step} aria-pressed={bidIncrement === step} onClick={() => setBidIncrement(step)} className="rounded-lg border border-white/10 bg-white/[.04] px-2 py-2 text-xs font-black text-white/75 data-[on=true]:border-[#ff7968] data-[on=true]:bg-[#ff7968]/15 data-[on=true]:text-[#ff9a8e]">+₹{step}cr</button>)}</div></div><button className="btn btn-primary relative mt-3 w-full !min-h-16 text-lg transition-transform active:scale-[.98]" disabled={busy || isPaused || remaining === 0 || !mine || mine.squad.length >= data.settings.squadSize || mine.budgetRemaining < nextBid || leader?.id === data.myMemberId} onClick={() => action("bid", storedIncrement)}><Gavel className="h-5 w-5" /> {isPaused ? "AUCTION PAUSED" : leader?.id === data.myMemberId ? "You hold the top bid" : "BID " + money(nextBid, data.settings.budget)} <Zap className="h-4 w-4" /></button>
                <p className="mt-2 text-center text-[10px] text-muted">{money(mine?.budgetRemaining ?? 0, data.settings.budget)} available · {mine?.squad.length ?? 0}/{data.settings.squadSize} signed</p>
                <p className="mt-3 text-center text-[10px] font-semibold text-muted">{isPaused ? "TIMER FROZEN · Waiting for the host to resume." : "AUTO-CLOSE · Highest bidder wins when the 10-second timer expires."}</p>
                {data.isHost && <button type="button" className="btn btn-ghost mt-2 w-full !border !border-rose-400/25 !text-rose-300 hover:!bg-rose-400/10" disabled={busy} onClick={() => { if (window.confirm("Mark " + (player?.name ?? "this player") + " as UNSOLD and move to the next player?")) void action("unsold"); }}>Mark player UNSOLD</button>}
              </> : <p className="py-12 text-center text-sm text-muted">Waiting for the next player lot…</p>}
            </div>

            <div className="card">
              <div className="flex items-center justify-between"><div><p className="eyebrow">BID HISTORY</p><h3 className="h-display mt-1 text-xl">The bidding war</h3></div><span className="chip">{data.bids.length} bids</span></div>
              <div className="mt-4 space-y-2">{data.bids.slice(0, 8).map((bid, index) => { const bidPlayer = data.players.find((item) => item.id === bid.playerId); const color = bid.teamColor || teamColor(bid.teamName); const isCurrent = bid.playerId === player?.id; return <div key={`${bid.playerId}-${bid.createdAt}-${index}`} className="relative overflow-hidden rounded-xl border border-white/[.07] bg-white/[.035] px-3 py-3"><span className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: color }} /><div className="flex items-center justify-between gap-3 pl-2"><div className="flex min-w-0 items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} /><div className="min-w-0"><p className="truncate text-xs font-black" style={{ color }}>{bid.teamName}</p><p className="truncate text-[11px] text-white/75">{isCurrent ? "raised the bid" : "bid"} for <b>{bidPlayer?.name ?? "a player"}</b></p><p className="text-[9px] text-muted">{isCurrent ? "LIVE BIDDING" : "EARLIER BID"}</p></div></div><b className="shrink-0 text-sm tabular-nums" style={{ color }}>{money(bid.amount, data.settings.budget)}</b></div></div>; })}{data.bids.length === 0 && <p className="py-5 text-center text-sm text-muted">The first bid is waiting to happen.</p>}</div>
            </div>
          </div>

          <aside className="hidden space-y-4 lg:sticky lg:top-4 lg:block">
            <div className="card">
              <div className="flex items-center justify-between"><div><p className="eyebrow">THE FRANCHISES</p><h3 className="h-display mt-1 text-xl">Manager leaderboard</h3></div><Medal className="h-5 w-5 text-lavender" /></div>
              <div className="mt-4 space-y-2">{sortedMembers.map((member, index) => {
                const spent = member.squad.reduce((sum, pick) => sum + pick.price, 0);
                const expanded = expandedTeamId === member.id || member.id === data.myMemberId;
                const accent = member.teamColor || teamColor(member.teamName);
                return <article key={member.id} className={"rounded-xl border p-3 " + (member.id === data.myMemberId ? "border-violet/40 bg-violet/10" : "border-white/[.06] bg-white/[.025]")}>
                  <div className="flex items-center justify-between gap-2"><div className="flex min-w-0 items-center gap-2"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-xs font-black text-white" style={{ backgroundColor: `${member.teamColor || teamColor(member.teamName)}25`, color: member.teamColor || teamColor(member.teamName), border: `1px solid ${(member.teamColor || teamColor(member.teamName))}66` }}>{member.teamName.slice(0, 1).toUpperCase()}</span><div className="min-w-0"><p className="truncate text-sm font-black">{member.teamName}</p><p className="text-[10px] text-muted">{member.id === data.myMemberId ? "YOUR TEAM" : member.displayName}</p></div></div><b className="shrink-0 text-sm text-lavender">{money(member.budgetRemaining, data.settings.budget)}</b></div>
                  <div className="mt-3 flex items-center justify-between text-[10px] text-muted"><span>{member.squad.length}/{data.settings.squadSize} players</span><span>Spent {money(spent, data.settings.budget)}</span></div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-black/30"><div className="h-full rounded-full transition-all" style={{ width: Math.max(0, Math.min(100, member.budgetRemaining / data.settings.budget * 100)) + "%", backgroundColor: accent }} /></div>
                  <button type="button" className="mt-2 w-full text-left text-[10px] font-black uppercase tracking-wider text-lavender" aria-expanded={expanded} onClick={() => setExpandedTeamId(expanded ? null : member.id)}>{expanded ? "Hide squad" : "View squad"} · {member.squad.length}</button>
                  {member.id === data.myMemberId && <div className="mt-3 border-t border-white/10 pt-3">
                    <div className="mb-2 flex items-center justify-between"><span className="text-[9px] font-black uppercase tracking-[.16em] text-muted">Your team identity</span><span className="text-[9px] font-bold" style={{ color: accent }}>CUSTOM COLOUR</span></div>
                    <div className="flex flex-wrap gap-2">{TEAM_COLORS.map((color) => <button key={color} type="button" aria-label={`Choose team colour ${color}`} aria-pressed={accent.toLowerCase() === color} disabled={colorBusy} onClick={async () => { setColorBusy(true); try { await call("/api/auction/" + code, { method: "POST", body: JSON.stringify({ action: "team-color", color }) }); await refresh(); } catch (e) { setError(e instanceof Error ? e.message : "Could not update team colour."); } finally { setColorBusy(false); } }} className="grid h-7 w-7 place-items-center rounded-full border-2 transition-transform hover:scale-110 disabled:opacity-50" style={{ backgroundColor: color, borderColor: accent.toLowerCase() === color ? "#fff" : color, boxShadow: accent.toLowerCase() === color ? "0 0 0 2px #ffffff40" : "none" }}>{accent.toLowerCase() === color && <span className="text-[11px] font-black text-[#10131b]">✓</span>}</button>)}</div>
                  </div>}

                  {expanded && <div className="mt-2 space-y-1 border-t border-white/10 pt-2">{member.squad.map((pick) => <div key={pick.playerId} className="flex items-center justify-between gap-2 text-xs"><span className="truncate">{data.players.find((item) => item.id === pick.playerId)?.name ?? "Player"}</span><b className="shrink-0 text-lavender">{money(pick.price, data.settings.budget)}</b></div>)}{member.squad.length === 0 && <p className="text-[10px] text-muted">No players signed yet.</p>}</div>}
                </article>;
              })}</div>
            </div>
            <div className="card">
              <div className="flex items-center gap-2"><Wallet className="h-4 w-4 text-lavender" /><h3 className="font-black">Your squad strategy</h3></div>
              <p className="mt-1 text-xs text-muted">{mine?.teamName} · {money(mine?.budgetRemaining ?? 0, data.settings.budget)} remaining</p>
              <div className="mt-4 grid grid-cols-2 gap-2">{[["BATTERS", "bat"], ["BOWLERS", "bowl"], ["ALL-ROUNDERS", "all"], ["KEEPERS", "wicket"]].map(([label, role]) => <div key={role} className="rounded-xl bg-black/20 p-3"><p className="text-[9px] font-black tracking-widest text-muted">{label}</p><p className="h-display mt-1 text-2xl text-lavender">{mine ? roleCount(mine, data.players, role) : 0}</p></div>)}</div>
              <div className="mt-4 flex items-center justify-between text-xs"><span className="text-muted">Squad completion</span><b>{mine?.squad.length ?? 0}/{data.settings.squadSize}</b></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-black/30"><div className="progress-violet h-full rounded-full transition-all" style={{ width: Math.min(100, ((mine?.squad.length ?? 0) / data.settings.squadSize) * 100) + "%" }} /></div>
              <div className="mt-4 border-t border-white/10 pt-3"><div className="mb-2 flex items-center justify-between"><p className="text-[10px] font-black uppercase tracking-widest text-muted">Your signed players</p><span className="chip">{mine?.squad.length ?? 0} / {data.settings.squadSize}</span></div><div className="max-h-64 space-y-2 overflow-y-auto pr-1">{mine?.squad.map((pick,index) => { const signed=data.players.find((item)=>item.id===pick.playerId); return <div key={pick.playerId} className="flex items-center gap-2 rounded-lg bg-black/20 px-3 py-2"><span className="text-[9px] font-black text-muted">{String(index+1).padStart(2,"0")}</span><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold">{signed?.name ?? "Player"}</p><p className="text-[9px] uppercase text-muted">{signed?.role ?? "Player"}</p></div><b className="shrink-0 text-xs text-lavender">{money(pick.price,data.settings.budget)}</b></div>; })}{!mine?.squad.length && <p className="py-3 text-xs text-muted">Your signings will appear here as players are sold.</p>}</div></div>
            </div>
          </aside>
        </section>
      )}


      {data.status === "live" && <>
        <button type="button" onClick={() => setTeamDrawerOpen(true)} className="fixed right-0 top-1/2 z-40 flex -translate-y-1/2 items-center gap-2 rounded-l-xl border border-r-0 border-violet/50 bg-[#171326]/95 px-3 py-4 text-[10px] font-black tracking-[.18em] text-lavender shadow-2xl backdrop-blur lg:hidden" aria-label="Open teams and budgets">
          <Users className="h-4 w-4" /><span className="[writing-mode:vertical-rl] rotate-180">TEAMS</span><span className="rounded-full bg-violet/30 px-1.5 py-1 text-[9px]">{data.members.length}</span>
        </button>
        {teamDrawerOpen && <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close teams panel" onClick={() => setTeamDrawerOpen(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <aside role="dialog" aria-modal="true" aria-label="Teams, budgets and squads" className="absolute inset-y-0 right-0 flex w-[min(92vw,410px)] flex-col border-l border-white/10 bg-[#100d1b] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
              <div><p className="eyebrow">LIVE AUCTION · ROOM {code}</p><h2 className="h-display mt-1 text-2xl">Teams & budgets</h2><p className="mt-1 text-[11px] text-muted">Track every purse and every signing.</p></div>
              <button type="button" onClick={() => setTeamDrawerOpen(false)} className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 text-white/70" aria-label="Close panel">✕</button>
            </div>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
              {sortedMembers.map((member, index) => {
                const spent = member.squad.reduce((sum, pick) => sum + pick.price, 0);
                const accent = member.teamColor || teamColor(member.teamName);
                const isMine = member.id === data.myMemberId;
                return <article key={member.id} className={"rounded-2xl border p-3 " + (isMine ? "border-violet/50 bg-violet/10" : "border-white/10 bg-white/[.025]")}>
                  <div className="flex items-center gap-2">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-black" style={{ color: accent, backgroundColor: accent + "22", border: "1px solid " + accent + "66" }}>{member.teamName.slice(0,1).toUpperCase()}</span>
                    <div className="min-w-0 flex-1"><p className="truncate text-sm font-black">{member.teamName}{isMine ? " · YOU" : ""}</p><p className="text-[10px] text-muted">{member.displayName}</p></div>
                    <div className="text-right"><p className="text-sm font-black" style={{color:accent}}>{money(member.budgetRemaining,data.settings.budget)}</p><p className="text-[9px] uppercase tracking-wider text-muted">Purse left</p></div>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <div className="rounded-lg bg-black/25 p-2"><p className="text-[9px] text-muted">PLAYERS</p><b className="text-sm">{member.squad.length}/{data.settings.squadSize}</b></div>
                    <div className="rounded-lg bg-black/25 p-2"><p className="text-[9px] text-muted">SPENT</p><b className="text-xs">{money(spent,data.settings.budget)}</b></div>
                    <div className="rounded-lg bg-black/25 p-2"><p className="text-[9px] text-muted">ROLES</p><b className="text-xs">{roleCount(member,data.players,"bat")}B · {roleCount(member,data.players,"bowl")}BL</b></div>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/40"><div className="h-full rounded-full" style={{width:Math.max(0,Math.min(100,member.budgetRemaining/data.settings.budget*100))+"%",backgroundColor:accent}} /></div>
                  <div className="mt-3 border-t border-white/10 pt-2">
                    <div className="mb-2 flex items-center justify-between"><p className="text-[9px] font-black uppercase tracking-[.16em] text-muted">{isMine ? "Your full squad" : "Squad"}</p><span className="text-[10px] font-bold" style={{color:accent}}>{member.squad.length} signed</span></div>
                    {member.squad.length ? <div className="space-y-1.5">{member.squad.map((pick, slot) => { const picked=data.players.find((item)=>item.id===pick.playerId); return <div key={pick.playerId} className="flex items-center gap-2 rounded-lg bg-black/25 px-2.5 py-2"><span className="w-5 text-[9px] font-black text-muted">{String(slot+1).padStart(2,"0")}</span><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold">{picked?.name ?? "Player"}</p><p className="text-[9px] uppercase text-muted">{picked?.role ?? "Player"}</p></div><b className="text-xs text-lavender">{money(pick.price,data.settings.budget)}</b></div>; })}</div> : <p className="py-2 text-xs text-muted">No players signed yet.</p>}
                  </div>
                </article>;
              })}
            </div>
            <div className="border-t border-white/10 p-3"><button type="button" onClick={() => setTeamDrawerOpen(false)} className="btn btn-primary w-full">Back to live bidding <Gavel className="h-4 w-4" /></button></div>
          </aside>
        </div>}
      </>}

      <footer className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[.07] bg-white/[.02] px-4 py-3 text-[10px] text-muted"><span className="flex items-center gap-2"><Clock3 className="h-3.5 w-3.5" /> Server-validated bidding · 10-second auto-close</span><span>Virtual in-game purse only · No cash prizes</span></footer>
    </div>
  );
}
