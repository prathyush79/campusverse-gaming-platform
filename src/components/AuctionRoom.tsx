"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, Activity, BadgeCheck, BriefcaseBusiness, Clock3, Crown, Gavel, Medal, MessageSquare, Settings2, ShieldCheck, Sparkles, Trophy, Users, Wallet, Zap, Volume2, VolumeX, Copy, Check } from "lucide-react";

type Player = { id: string; name: string; country: string; role: string; basePrice: number };
type SquadPick = { playerId: string; price: number };
type Member = { id: string; userId: string; displayName: string; teamName: string; teamColor: string; budgetRemaining: number; squad: SquadPick[] };
type RoomData = {
  code: string; name: string; status: string; hostId: string; isHost: boolean;
  settings: { budget: number; squadSize: number; increment: number; timerSeconds: number };
  state: { lotIndex: number; currentBid: number; currentBidderMemberId: string | null; endsAt: number | null; pausedAt?: number | null; pausedRemainingMs?: number | null; playerIds: string[]; soldPlayerIds: string[]; unsoldPlayerIds: string[]; rtmPending?: { playerId: string; price: number; winnerMemberId: string; expiresAt: number } | null; rtmUses?: Record<string, number> };
  currentPlayer: Player | null; members: Member[]; myMemberId: string;
  bids: { amount: number; playerId: string; teamName: string; teamColor: string; createdAt: string }[]; players: Player[];
};

async function call(url: string, init?: RequestInit) {
  const response = await fetch(url, { cache: "no-store", ...init, headers: { "Content-Type": "application/json", ...init?.headers } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed.");
  return data;
}

function money(value: number, _budget: number) { return `₹${Number(value.toFixed(2)).toString()}cr`; }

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
  const bidIncrement = 0.2;
  const [soundOn, setSoundOn] = useState(false);
  const [roomCodeCopied, setRoomCodeCopied] = useState(false);
  const [lotTab, setLotTab] = useState<"upcoming" | "sold" | "unsold">("upcoming");
  const [lotSearch, setLotSearch] = useState("");
  const [playerPoolFilter, setPlayerPoolFilter] = useState("All");
  const [playerPoolSearch, setPlayerPoolSearch] = useState("");
  const [infoTab, setInfoTab] = useState<"players" | "activity" | "squads" | "managers" | "my-team">("players");
  const [activeAuctionSection, setActiveAuctionSection] = useState<"auction" | "players" | "squads" | "activity" | "managers">("auction");
  const [colorBusy, setColorBusy] = useState(false);
  const audioRef = useRef<AudioContext | null>(null);
  const refreshInFlightRef = useRef(false);
  const lastBidRef = useRef<number | null>(null);
  const lastSoldRef = useRef<number | null>(null);
  const lastUnsoldRef = useRef<number | null>(null);
  const lastSecondRef = useRef<number | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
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
  async function copyRoomCode() {
    try {
      await navigator.clipboard.writeText(code);
      setRoomCodeCopied(true);
      window.setTimeout(() => setRoomCodeCopied(false), 1600);
    } catch {
      setError("Could not copy the room code. Please copy it manually.");
    }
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
  const liveRemaining = data?.state?.rtmPending ? Math.max(0, Math.ceil((data.state.rtmPending.expiresAt - now) / 1000)) : data?.state?.pausedAt ? Math.max(0, Math.ceil((data.state.pausedRemainingMs ?? 0) / 1000)) : data?.state?.endsAt ? Math.max(0, Math.ceil((data.state.endsAt - now) / 1000)) : 0;
  useEffect(() => {
    const bid = data?.state?.currentBid ?? 0; const sold = data?.state?.soldPlayerIds?.length ?? 0; const unsold = data?.state?.unsoldPlayerIds?.length ?? 0;
    if (lastBidRef.current !== null && bid !== lastBidRef.current && bid > 0) playSound("bid");
    if (lastSoldRef.current !== null && sold !== lastSoldRef.current) playSound("sold");
    if (lastUnsoldRef.current !== null && unsold !== lastUnsoldRef.current) playSound("unsold");
    if (lastSecondRef.current !== null && liveRemaining !== lastSecondRef.current && liveRemaining > 0 && liveRemaining <= 5) playSound("tick");
    lastBidRef.current = bid; lastSoldRef.current = sold; lastUnsoldRef.current = unsold; lastSecondRef.current = liveRemaining;
  }, [data?.state?.currentBid, data?.state?.soldPlayerIds?.length, data?.state?.unsoldPlayerIds?.length, liveRemaining, soundOn]);

  const inFinalCountdown = liveRemaining > 0 && liveRemaining <= 3;
  const rivalry = useMemo(() => {
    const counts = new Map<string, { teamName: string; teamColor: string; bids: number; spend: number }>();
    for (const bid of data?.bids ?? []) {
      const current = counts.get(bid.teamName) ?? { teamName: bid.teamName, teamColor: bid.teamColor, bids: 0, spend: 0 };
      current.bids += 1;
      current.spend += bid.amount;
      counts.set(bid.teamName, current);
    }
    const active = [...counts.values()].sort((a,b) => b.bids-a.bids || b.spend-a.spend);
    const spenders = [...(data?.members ?? [])].map(member => ({teamName:member.teamName,teamColor:member.teamColor,spent:member.squad.reduce((sum,pick)=>sum+pick.price,0)})).sort((a,b)=>b.spent-a.spent);
    const bargains = (data?.members ?? []).flatMap(member => member.squad.map(pick => ({teamName:member.teamName,teamColor:member.teamColor,player:data?.players.find(p=>p.id===pick.playerId),price:pick.price}))).filter(item=>item.player).sort((a,b)=>(a.price/(a.player?.basePrice||1))-(b.price/(b.player?.basePrice||1)));
    const pairCounts = new Map<string,{teams:string[];count:number}>();
    const byPlayer = new Map<string,Set<string>>();
    for(const bid of data?.bids ?? []) { const teams=byPlayer.get(bid.playerId) ?? new Set<string>(); teams.add(bid.teamName); byPlayer.set(bid.playerId,teams); }
    for(const teams of byPlayer.values()) { const names=[...teams].sort(); for(let i=0;i<names.length;i++) for(let j=i+1;j<names.length;j++){const key=names[i]+"::"+names[j];const item=pairCounts.get(key)??{teams:[names[i],names[j]],count:0};item.count++;pairCounts.set(key,item);} }
    const battle=[...pairCounts.values()].sort((a,b)=>b.count-a.count)[0];
    return { active: active[0], spender: spenders[0], bargain: bargains[0], battle, totalBids: data?.bids.length ?? 0 };
  }, [data?.bids, data?.members, data?.players]);
  useEffect(() => {
    refresh();
    // Poll more frequently only during the final seconds so a remote bid
    // clears the countdown promptly without increasing normal room traffic.
    const poll = setInterval(refresh, inFinalCountdown ? 400 : 1500);
    const clock = setInterval(() => setNow(Date.now()), 250);
    return () => { clearInterval(poll); clearInterval(clock); };
  }, [refresh, inFinalCountdown]);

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
  const remaining = state.rtmPending ? Math.max(0, Math.ceil((state.rtmPending.expiresAt - now) / 1000)) : isPaused ? Math.max(0, Math.ceil((state.pausedRemainingMs ?? 0) / 1000)) : state.endsAt ? Math.max(0, Math.ceil((state.endsAt - now) / 1000)) : 0;
  const leader = data.members.find((member) => member.id === state.currentBidderMemberId);
  const rtmUsed = state.rtmUses?.[data.myMemberId] ?? 0;
  const rtmAvailable = 2 - rtmUsed;
  const canUseRtm = Boolean(state.rtmPending && state.rtmPending.winnerMemberId !== data.myMemberId && rtmAvailable > 0 && mine && mine.squad.length < data.settings.squadSize && mine.budgetRemaining >= state.rtmPending.price + Math.max(0, data.settings.squadSize - mine.squad.length - 1) * 2);
  const mine = data.members.find((member) => member.id === data.myMemberId);
  const storedIncrement = 0.2;
  const nextBid = state.currentBid === 0 ? (player?.basePrice ?? 2) : state.currentBid + storedIncrement;
  const soldCount = state.soldPlayerIds?.length ?? 0;
  const totalLots = state.playerIds?.length ?? data.players.length;
  const progress = totalLots ? Math.min(100, (state.lotIndex / totalLots) * 100) : 0;
  return (
    <div className="auction-theme rise mx-auto max-w-6xl space-y-5 pb-10">
      <div className="auction-roombar">
        <Link href="/auction" className="auction-back"><ArrowLeft className="h-4 w-4" /><span>AUCTIONS</span></Link>
        <div className="auction-brand"><span className="auction-brand-mark">F</span><span>FIASCO <i>AUCTION</i></span></div>
        <div className="auction-room-actions">
          <span className="auction-room-code"><span>ROOM</span><b>{code}</b><button type="button" aria-label={roomCodeCopied ? "Room code copied" : "Copy room code"} title={roomCodeCopied ? "Copied" : "Copy room code"} onClick={() => void copyRoomCode()}>{roomCodeCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}</button></span>
          <button type="button" onClick={toggleSound} className="auction-sound" aria-label={soundOn ? "Mute auction sounds" : "Enable auction sounds"} title={soundOn ? "Mute auction sounds" : "Tap to enable auction sounds"}>{soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}<span>{soundOn ? "SOUND ON" : "SOUND OFF"}</span></button>
        </div>
      </div>

      {data.status !== "live" && <header className="glass-hero auction-league-strip !overflow-hidden !p-4 sm:!p-5">
        <div className="hero-orb hero-orb-one" /><div className="hero-orb hero-orb-two" /><div className="hero-grid" />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><span className="auction-live-pill"><span /> {data.status === "live" ? "LIVE AUCTION" : data.status.toUpperCase()}</span><span className="auction-league-name">{data.name}</span></div>
          </div>
          <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-black/20 p-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-violet/20 text-lavender"><Users className="h-5 w-5" /></div>
            <div><p className="text-2xl font-black leading-none">{data.members.length}<span className="text-sm text-white/40">/8</span></p><p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-muted">Managers</p></div>

          </div>
        </div>
        {data.status === "live" && <div className="relative mt-6"><div className="mb-2 flex justify-between text-[10px] font-black uppercase tracking-widest text-white/50"><span>Auction progress</span><span>{state.lotIndex} / {totalLots} lots · {soldCount} sold</span></div><div className="h-1.5 overflow-hidden rounded-full bg-black/30"><div className="progress-violet h-full rounded-full transition-all duration-500" style={{ width: progress + "%" }} /></div></div>}
      </header>}

      {error && <p className="notice notice-danger" role="alert">{error}</p>}

      {data.status === "waiting" ? (
        <section className="space-y-5">
          <div className="card-spotlight space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="eyebrow">PRE-AUCTION LOBBY</p><h2 className="h-display mt-2 text-3xl">Managers, assemble.</h2><p className="mt-2 max-w-xl text-sm text-muted">Share the room code, get your managers in, and preview every player before the first bid.</p></div>
              <div className="rounded-2xl border border-violet/25 bg-violet/10 px-4 py-3 text-right"><p className="text-2xl font-black text-lavender">{data.members.length}<span className="text-sm text-white/40">/8</span></p><p className="text-[9px] font-black uppercase tracking-widest text-muted">Managers joined</p></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{data.members.map((member) => { const accent = member.teamColor || teamColor(member.teamName); return <div key={member.id} className="rounded-2xl border border-white/10 bg-black/15 p-3"><div className="flex items-center justify-between"><span className="grid h-9 w-9 place-items-center rounded-xl text-sm font-black" style={{ backgroundColor: `${accent}25`, color: accent, border: `1px solid ${accent}66` }}>{member.teamName.slice(0,1).toUpperCase()}</span>{member.userId === data.hostId && <Crown className="h-4 w-4 text-amber-300" />}</div><p className="mt-3 truncate text-sm font-black">{member.teamName}</p><p className="mt-1 truncate text-xs text-muted">{member.displayName}{member.userId === data.hostId ? " · HOST" : ""}</p><p className="mt-3 text-xs font-bold" style={{ color: accent }}>{money(member.budgetRemaining,data.settings.budget)} purse</p>{member.id === data.myMemberId && <div className="mt-3 border-t border-white/10 pt-3"><p className="mb-2 text-[9px] font-black uppercase tracking-widest text-muted">Choose your team colour</p><div className="flex flex-wrap gap-1.5">{TEAM_COLORS.map((color) => <button key={color} type="button" aria-label={color} aria-pressed={accent.toLowerCase() === color} disabled={colorBusy} onClick={async () => { setColorBusy(true); try { await call("/api/auction/" + code,{method:"POST",body:JSON.stringify({action:"team-color",color})}); await refresh(); } catch(e) { setError(e instanceof Error ? e.message : "Could not update team colour."); } finally { setColorBusy(false); } }} className="h-6 w-6 rounded-full border-2 transition-transform hover:scale-110 disabled:opacity-50" style={{backgroundColor:color,borderColor:accent.toLowerCase()===color?"#fff":color,boxShadow:accent.toLowerCase()===color?"0 0 0 2px #ffffff40":"none"}} />)}</div></div>}</div>; })}</div>
            {data.isHost ? <button className="btn btn-primary w-full !min-h-14" disabled={busy || data.members.length < 2} onClick={() => action("start")}>{busy ? "Preparing auction…" : "Launch the auction"} <Gavel className="h-4 w-4" /></button> : <p className="rounded-xl border border-white/10 bg-white/[.03] p-3 text-sm text-muted">You’re in. Waiting for the host to start the auction.</p>}
          </div>

          <div className="card auction-player-pool !p-4 sm:!p-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div><p className="eyebrow">THE PLAYER DRAFT</p><h2 className="h-display mt-1 text-2xl sm:text-3xl">Players going under the hammer</h2><p className="mt-1 text-xs text-muted">This is the complete auction pool, in the exact order players will appear.</p></div>
              <div className="rounded-xl border border-violet/25 bg-violet/10 px-4 py-2 text-right"><p className="text-xl font-black text-lavender">{data.players.length}</p><p className="text-[9px] font-black uppercase tracking-widest text-muted">Players in pool</p></div>
            </div>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <div className="relative min-w-0 flex-1"><input aria-label="Search auction players" className="input !pl-4" placeholder="Search player or country…" value={playerPoolSearch} onChange={(e)=>setPlayerPoolSearch(e.target.value)} /></div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">{["All","Batter","Bowler","All-rounder","Wicketkeeper"].map((role)=> <button key={role} type="button" onClick={()=>setPlayerPoolFilter(role)} aria-pressed={playerPoolFilter===role} className={"shrink-0 rounded-lg border px-3 py-2 text-[10px] font-black transition " +(playerPoolFilter===role?"border-violet/50 bg-violet/20 text-lavender":"border-white/10 bg-white/[.03] text-white/55 hover:text-white")}>{role}</button>)}</div>
            </div>
            <div className="mt-4 flex items-center justify-between border-b border-white/10 pb-2 text-[9px] font-black uppercase tracking-[.16em] text-muted"><span>Player · Country · Role</span><span>Base price</span></div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{data.players.map((item,index)=>({item,index})).filter(({item})=>(playerPoolFilter==="All"||item.role===playerPoolFilter)&&(`${item.name} ${item.country}`.toLowerCase().includes(playerPoolSearch.trim().toLowerCase()))).map(({item,index})=><div key={item.id} className="auction-player-row group flex min-w-0 items-center gap-3 rounded-xl border border-white/[.07] bg-white/[.025] px-3 py-3 transition">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-violet/10 text-[10px] font-black text-lavender">{String(index+1).padStart(2,"0")}</span>
              <div className="min-w-0 flex-1"><p className="truncate text-xs font-black sm:text-sm">{item.name}</p><p className="mt-1 truncate text-[9px] uppercase tracking-wider text-muted">{item.country} <span className="px-1 text-white/20">·</span> {item.role}</p></div>
              <div className="shrink-0 text-right"><p className="text-xs font-black text-lavender">{money(item.basePrice,data.settings.budget)}</p><p className="text-[8px] uppercase tracking-wider text-muted">Base</p></div>
            </div>)}</div>
            {data.players.filter((item)=>(playerPoolFilter==="All"||item.role===playerPoolFilter)&&(`${item.name} ${item.country}`.toLowerCase().includes(playerPoolSearch.trim().toLowerCase()))).length===0&&<p className="py-10 text-center text-sm text-muted">No players match that search.</p>}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3"><p className="text-[10px] text-muted">All players are shown in auction order. Base prices use the virtual purse.</p><span className="chip">{data.players.filter((item)=>(playerPoolFilter==="All"||item.role===playerPoolFilter)&&(`${item.name} ${item.country}`.toLowerCase().includes(playerPoolSearch.trim().toLowerCase()))).length} shown</span></div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[.07] bg-white/[.025] px-4 py-3"><div><p className="text-[10px] font-black uppercase tracking-widest text-muted">Auction format</p><p className="mt-1 text-xs text-white/75">₹120cr virtual purse · {data.settings.squadSize}-player squads · 10-second bids · 2–8 managers</p></div><span className="chip">PRIVATE LEAGUE</span></div>
        </section>
      ) : data.status === "completed" ? (
        <section className="space-y-5">
          <div className="card-spotlight overflow-hidden text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-violet/20 text-lavender"><Trophy className="h-7 w-7" /></div>
            <p className="eyebrow mt-4">THE HAMMER HAS FALLEN</p><h2 className="h-display mt-2 text-4xl sm:text-5xl">Squads locked.</h2>
            <p className="mx-auto mt-3 max-w-lg text-sm text-muted">The auction is complete. Check the final team builds, compare your rivals and take your XI into Full Squad hand cricket.</p>
            <div className="mx-auto mt-5 max-w-xs"><p className="label">MATCH LENGTH</p><div className="seg">{[1, 2, 3, 5].map((value) => <button type="button" key={value} data-on={overs === value} aria-pressed={overs === value} onClick={() => setOvers(value)}>{value} ov</button>)}</div></div>
          </div>
          <div className="auction-awards-grid">
            {[
              {label:"BIGGEST SPENDER",value:sortedMembers.slice().sort((a,b)=>b.squad.reduce((n,p)=>n+p.price,0)-a.squad.reduce((n,p)=>n+p.price,0))[0],detail:"Most credits committed"},
              {label:"DEEPEST PURSE",value:sortedMembers.slice().sort((a,b)=>b.budgetRemaining-a.budgetRemaining)[0],detail:"Most budget left"},
              {label:"SQUAD BUILDER",value:sortedMembers.slice().sort((a,b)=>b.squad.length-a.squad.length)[0],detail:"Most players signed"}
            ].map((award,index)=><article key={award.label}><span>{["💸","👑","🧩"][index]}</span><p>{award.label}</p><strong>{award.value?.teamName ?? "—"}</strong><small>{award.detail}</small></article>)}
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
        <section className="space-y-4">
          <div className="space-y-4">
            <div className="card-spotlight relative overflow-hidden !p-4 sm:!p-6">
              <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-violet/15 blur-3xl" />
              <div className="auction-ball-stage" aria-hidden="true"><div className="auction-ball-halo" /><div className="auction-ball"><span /></div><div className="auction-ball-caption">THE PLAYER IS ON THE BLOCK</div></div>
              <div className="relative flex flex-wrap items-center justify-between gap-2"><span className="auction-live-pill"><span /> LIVE LOT {state.lotIndex + 1}</span><span className="auction-stage-label">PLAYER AUCTION</span></div>
              {isPaused && <div role="status" className="relative mt-4 flex items-center gap-3 rounded-xl border border-amber-300/30 bg-amber-300/10 px-4 py-3"><span className="h-2.5 w-2.5 rounded-full bg-amber-300" /><div><p className="text-xs font-black tracking-[.18em] text-amber-200">AUCTION PAUSED</p><p className="mt-0.5 text-[11px] text-white/65">Bidding is temporarily disabled · {remaining}s preserved</p></div></div>}
              {data.isHost && <button type="button" className={"relative mt-3 w-full rounded-xl border px-4 py-3 text-sm font-black transition " + (isPaused ? "border-emerald-300/30 bg-emerald-300/10 text-emerald-200" : "border-amber-300/25 bg-amber-300/10 text-amber-100")} disabled={busy} onClick={() => void action(isPaused ? "resume" : "pause")}>{busy ? "PLEASE WAIT…" : isPaused ? "▶  RESUME AUCTION" : "Ⅱ  PAUSE AUCTION"}</button>}
              {player ? <>
                <div key={player.id} className="auction-player-spotlight">
                  <div className="auction-player-portrait">
                    <span className="auction-player-initials">{player.name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()}</span>
                    <img src={`/api/auction/player-image?playerId=${encodeURIComponent(player.id)}`} alt={player.name} loading="lazy" onError={(event) => { event.currentTarget.style.display = "none"; }} />
                    <span className="auction-player-portrait-glow" />
                  </div>
                  <div className="auction-player-copy">
                    <span className="auction-role-tag">{player.role.toUpperCase()}</span>
                    <p className="auction-player-first">{player.name.split(" ").slice(0,-1).join(" ") || player.name}</p>
                    <h2 className="auction-player-last">{player.name.split(" ").slice(-1)[0]}</h2>
                    <p className="auction-player-country"><span aria-hidden="true">{player.country === "India" ? "🇮🇳" : player.country === "Australia" ? "🇦🇺" : player.country === "England" ? "🏴" : player.country === "New Zealand" ? "🇳🇿" : player.country === "South Africa" ? "🇿🇦" : player.country === "Pakistan" ? "🇵🇰" : player.country === "Bangladesh" ? "🇧🇩" : player.country === "Afghanistan" ? "🇦🇫" : "🏏"}</span>{player.country}</p>
                    <span className="auction-base-price">BASE · {money(player.basePrice, data.settings.budget)}</span>
                  </div>
                </div>
                {!isPaused && remaining > 0 && remaining <= 3 && <div key={remaining} className="auction-countdown-stage" aria-live="assertive"><div className="auction-countdown-numbers"><span className={remaining === 3 ? "is-current" : ""}>3</span><span className={remaining === 2 ? "is-current" : ""}>2</span><span className={remaining === 1 ? "is-current" : ""}>1</span></div><p>{remaining === 3 ? "GET READY!" : remaining === 2 ? "GOING TWICE!" : "LAST CALL!"}</p></div>}
                <div className="auction-bid-metrics relative mt-6 rounded-2xl border border-violet/25 bg-black/25 p-4 sm:p-5">
                  <div className="flex items-end justify-between gap-3"><div><p className="eyebrow">CURRENT BID</p><p className="h-display mt-1 text-5xl tabular-nums text-lavender sm:text-6xl">{state.currentBid ? money(state.currentBid, data.settings.budget) : "—"}</p></div><div className="text-right"><p className="text-[10px] font-black uppercase tracking-widest text-muted">Time remaining</p><p className={"h-display mt-1 text-4xl tabular-nums transition-colors " + (remaining <= 5 ? "text-danger animate-pulse" : "text-white")}>{remaining}<span className="text-base">s</span></p></div></div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"><div className={"h-full rounded-full transition-[width] duration-300 " + (remaining <= 5 ? "bg-rose-400" : "bg-lavender")} style={{ width: Math.max(0, Math.min(100, remaining * 10)) + "%" }} /></div>
                  {bidMessage && <p role="status" className="mt-3 rounded-lg border border-emerald-300/20 bg-emerald-300/10 px-3 py-2 text-center text-[10px] font-black tracking-widest text-emerald-200 animate-pulse">{bidMessage}</p>}
                  <div className="mt-4 flex items-center justify-between gap-2 rounded-xl bg-white/[.04] px-3 py-2"><div className="flex min-w-0 items-center gap-2"><span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: leader ? (leader.teamColor || teamColor(leader.teamName)) : "#ffffff40", boxShadow: leader ? `0 0 14px ${(leader.teamColor || teamColor(leader.teamName))}88` : "none" }} /><Crown className="h-4 w-4 text-amber-300" /><div className="min-w-0"><p className="text-[9px] font-bold uppercase tracking-widest text-muted">Highest bidder</p><p className="truncate text-sm font-black">{leader?.teamName ?? "Opening bid awaits"}</p><p className="text-[10px] text-muted">{leader ? `${leader.displayName} is leading this player` : "Be the first to bid"}</p></div></div>{leader && <span className="chip" style={{ borderColor: `${leader.teamColor || teamColor(leader.teamName)}88`, color: leader.teamColor || teamColor(leader.teamName) }}>LEADING</span>}</div>
                </div>
                <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#ffb52e]/30 bg-[#ffb52e]/10 px-3 py-3"><div><p className="text-[10px] font-black uppercase tracking-widest text-[#ffd65a]">Fixed bid increment</p><p className="mt-1 text-xs text-white/65">Every valid raise increases the bid by ₹20 lakh.</p></div><strong className="shrink-0 text-sm text-white">+₹0.20 Cr</strong></div><button className="btn btn-primary relative mt-3 w-full !min-h-16 text-lg transition-transform active:scale-[.98]" disabled={busy || isPaused || remaining === 0 || !mine || mine.squad.length >= data.settings.squadSize || mine.budgetRemaining < nextBid || leader?.id === data.myMemberId} onClick={() => action("bid", storedIncrement)}><Gavel className="h-5 w-5" /> {isPaused ? "AUCTION PAUSED" : leader?.id === data.myMemberId ? "You hold the top bid" : "BID " + money(nextBid, data.settings.budget)} <Zap className="h-4 w-4" /></button>
                {state.rtmPending && <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-[#ffb52e]/35 bg-[#ffb52e]/10 px-3 py-2"><div className="min-w-0"><p className="text-[10px] font-black uppercase tracking-wider text-[#ffd65a]">RTM window · {remaining}s</p><p className="text-[10px] text-white/65">Claim at {money(state.rtmPending.price,data.settings.budget)} · {rtmAvailable} cards left</p></div>{canUseRtm && <button type="button" className="shrink-0 rounded-lg border border-[#ffcf48]/60 bg-gradient-to-r from-[#ff8a32] to-[#ffd83d] px-3 py-2 text-xs font-black text-[#28102f] shadow-[0_0_16px_#ff9b3855]" disabled={busy} onClick={() => action("rtm")}>USE RTM</button>}{state.rtmPending.winnerMemberId === data.myMemberId && <span className="shrink-0 text-[10px] font-black text-white/65">YOUR BID LEADS</span>}{!canUseRtm && state.rtmPending.winnerMemberId !== data.myMemberId && <span className="shrink-0 text-[9px] font-bold text-white/55">NOT AVAILABLE</span>}</div>}
                <p className="mt-2 text-center text-[10px] text-muted">{money(mine?.budgetRemaining ?? 0, data.settings.budget)} available · {mine?.squad.length ?? 0}/{data.settings.squadSize} signed</p>
                <p className="mt-3 text-center text-[10px] font-semibold text-muted">{isPaused ? "TIMER FROZEN · Waiting for the host to resume." : "AUTO-CLOSE · Highest bidder wins when the 10-second timer expires."}</p>
                {data.isHost && <button type="button" className="btn btn-ghost mt-2 w-full !border !border-rose-400/25 !text-rose-300 hover:!bg-rose-400/10" disabled={busy} onClick={() => { if (window.confirm("Mark " + (player?.name ?? "this player") + " as UNSOLD and move to the next player?")) void action("unsold"); }}>Mark player UNSOLD</button>}
              </> : <p className="py-12 text-center text-sm text-muted">Waiting for the next player lot…</p>}
            </div>


          </div>
          <section className="auction-rivalry-panel" aria-label="Auction rivalry">
            <div className="auction-rivalry-heading"><div><p className="eyebrow">THE RACE WITHIN THE AUCTION</p><h3>Rivalry board</h3></div><span className="auction-rivalry-live"><i /> LIVE</span></div>
            <div className="auction-rivalry-grid">
              <article><span className="auction-rivalry-icon">⚡</span><p>MOST ACTIVE</p><strong style={{color:rivalry.active?.teamColor || "#ffbd4a"}}>{rivalry.active?.teamName ?? "No bids yet"}</strong><small>{rivalry.active ? `${rivalry.active.bids} bids in recent feed` : "First bid wins this title"}</small></article>
              <article><span className="auction-rivalry-icon">💰</span><p>BIGGEST SPENDER</p><strong style={{color:rivalry.spender?.teamColor || "#ffbd4a"}}>{rivalry.spender?.teamName ?? "—"}</strong><small>{rivalry.spender ? `${money(rivalry.spender.spent,data.settings.budget)} spent` : "Awaiting signings"}</small></article>
              <article><span className="auction-rivalry-icon">🏷️</span><p>BEST VALUE PICK</p><strong>{rivalry.bargain?.player?.name ?? "Waiting…"}</strong><small>{rivalry.bargain ? `${rivalry.bargain.teamName} · ${money(rivalry.bargain.price,data.settings.budget)} vs ${money(rivalry.bargain.player?.basePrice ?? 0,data.settings.budget)} base` : "First signing will set the mark"}</small></article>
              <article><span className="auction-rivalry-icon">🔥</span><p>TOP BIDDING RIVALRY</p><strong>{rivalry.battle?.teams.join(" × ") ?? "Not yet decided"}</strong><small>{rivalry.battle ? `${rivalry.battle.count} player pools both contested` : "A rivalry starts when two teams chase the same player"}</small></article>
            </div>
          </section>
          <section className="auction-live-preview">
            <div className="auction-live-preview-head"><div><span className="auction-feed-pulse" /> LIVE BIDDING <span className="auction-feed-count">{data.bids.filter((bid) => bid.playerId === player?.id).length} bids</span></div><div className="flex items-center gap-2"><span className="auction-purse-chip"><Wallet className="h-3 w-3" /> {money(mine?.budgetRemaining ?? 0,data.settings.budget)} left</span><button type="button" onClick={() => { setInfoTab("activity"); setActiveAuctionSection("activity"); document.getElementById("auction-league-hub")?.scrollIntoView({behavior:"smooth",block:"start"}); }}>VIEW ALL <ArrowUpRight className="h-3.5 w-3.5" /></button></div></div>
            <div className="auction-live-preview-list">
              {data.bids.filter((bid) => bid.playerId === player?.id).slice(0,3).map((bid,index) => <div key={bid.createdAt + bid.amount} className={"auction-live-preview-row " + (index===0 ? "is-leading" : "is-recent")}><span className="auction-live-avatar" style={{backgroundColor:bid.teamColor || teamColor(bid.teamName)}}>{bid.teamName.slice(0,1).toUpperCase()}</span><b>{bid.teamName}</b><strong>{money(bid.amount,data.settings.budget)}</strong>{index===0 && <em>LEADING</em>}</div>)}
              {data.bids.filter((bid) => bid.playerId === player?.id).length===0 && <p className="auction-feed-empty">No bids yet. Be the first to make a move.</p>}
            </div>
          </section>
          <section id="auction-league-hub" className="card auction-league-hub !overflow-hidden !p-0">
            <div className="border-b border-white/10 bg-white/[.025] p-3 sm:p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div><p className="eyebrow">AUCTION CONTROL CENTRE</p><h3 className="h-display mt-1 text-xl sm:text-2xl">League hub</h3></div>
                <span className="chip">{data.members.length} managers</span>
              </div>
              <div className="grid grid-cols-5 gap-1 rounded-xl border border-white/[.07] bg-black/25 p-1">
                {([
                  ["players", "Players", Gavel, data.players.length],
                  ["activity", "Activity", MessageSquare, data.bids.length],
                  ["squads", "Squads", BriefcaseBusiness, data.members.length],
                  ["managers", "Managers", Users, data.members.length],
                  ["my-team", "My team", Settings2, mine?.squad.length ?? 0],
                ] as const).map(([key, label, Icon, count]) => <button key={key} type="button" onClick={() => { setInfoTab(key); setActiveAuctionSection(key === "my-team" ? "squads" : key); }} aria-pressed={infoTab === key} className={"flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-3 text-[10px] font-black transition sm:flex-row sm:gap-2 sm:text-xs " + (infoTab === key ? "bg-violet/25 text-lavender shadow-[inset_0_0_0_1px_rgba(190,160,255,.2)]" : "text-white/45 hover:bg-white/[.04] hover:text-white/80")}>
                    <Icon className="h-4 w-4 shrink-0" /><span className="truncate">{label}</span><span className={"rounded-md px-1.5 py-0.5 text-[9px] " + (infoTab === key ? "bg-violet/30 text-lavender" : "bg-white/[.07] text-white/40")}>{count}</span>
                  </button>)}
              </div>
            </div>
            <div className="p-3 sm:p-5" onTouchStart={(event) => { swipeStartRef.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }} onTouchEnd={(event) => { const start = swipeStartRef.current; if (!start) return; const dx = event.changedTouches[0].clientX - start.x; const dy = event.changedTouches[0].clientY - start.y; swipeStartRef.current = null; if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.25) return; const tabs = ["players","squads","activity","managers"] as const; const current = Math.max(0,tabs.indexOf(infoTab === "my-team" ? "squads" : infoTab)); const next = Math.max(0,Math.min(tabs.length-1,current + (dx < 0 ? 1 : -1))); setInfoTab(tabs[next]); setActiveAuctionSection(tabs[next]); }}>
              {infoTab === "players" && (
                <div>
                  <div className="mb-4 flex flex-wrap items-end justify-between gap-2"><div><p className="eyebrow">THE PLAYER MARKET</p><h4 className="h-display mt-1 text-xl">Every player in the auction</h4><p className="mt-1 text-xs text-muted">Check who is coming up, who has been sold and each final price.</p></div><span className="chip">{trackedLots.length} players</span></div>
                  <div className="mb-3 flex flex-col gap-2 sm:flex-row"><input aria-label="Search auction players" className="input min-w-0 flex-1" placeholder="Search player or role…" value={playerPoolSearch} onChange={(event) => setPlayerPoolSearch(event.target.value)} /><div className="flex gap-1.5 overflow-x-auto pb-1">{["All","Batter","Bowler","All-rounder","Wicketkeeper"].map((role) => <button key={role} type="button" onClick={() => setPlayerPoolFilter(role)} aria-pressed={playerPoolFilter === role} className={"shrink-0 rounded-lg border px-3 py-2 text-[10px] font-black " + (playerPoolFilter === role ? "border-violet/50 bg-violet/20 text-lavender" : "border-white/10 bg-white/[.03] text-white/55")}>{role}</button>)}</div></div>
                  <div className="mb-3 grid grid-cols-3 gap-2">{([["upcoming","UPCOMING",trackedLots.filter((lot) => lot.status === "upcoming").length],["sold","SOLD",trackedLots.filter((lot) => lot.status === "sold").length],["unsold","UNSOLD",trackedLots.filter((lot) => lot.status === "unsold").length]] as const).map(([key,label,count]) => <button key={key} type="button" onClick={() => setLotTab(key)} aria-pressed={lotTab === key} className={"rounded-xl border px-2 py-2 text-center " + (lotTab === key ? "border-violet/50 bg-violet/15" : "border-white/10 bg-white/[.025]")}><b className="block text-sm">{count}</b><span className="text-[9px] font-black tracking-wider text-muted">{label}</span></button>)}</div>
                  <div className="space-y-2">{trackedLots.filter(({player: item,status}) => status === lotTab && (playerPoolFilter === "All" || item.role === playerPoolFilter) && (item.name + " " + item.country + " " + item.role).toLowerCase().includes(playerPoolSearch.trim().toLowerCase())).map(({player: item,status},index) => { const winningPick = data.members.flatMap((member) => member.squad.map((pick) => ({member,pick}))).find(({pick}) => pick.playerId === item.id); return <article key={item.id} className="flex items-center gap-3 rounded-xl border border-white/[.08] bg-white/[.025] p-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-violet/10 text-[10px] font-black text-lavender">{String(index+1).padStart(2,"0")}</span><div className="min-w-0 flex-1"><p className="truncate text-xs font-black">{item.name}</p><p className="mt-1 truncate text-[9px] uppercase tracking-wider text-muted">{item.country} · {item.role}</p>{winningPick && <p className="mt-1 truncate text-[10px] font-bold" style={{color:winningPick.member.teamColor || teamColor(winningPick.member.teamName)}}>Won by {winningPick.member.teamName}</p>}</div><div className="shrink-0 text-right"><b className="block text-xs text-lavender">{winningPick ? money(winningPick.pick.price,data.settings.budget) : money(item.basePrice,data.settings.budget)}</b><span className="text-[8px] font-black uppercase tracking-wider text-muted">{winningPick ? "SOLD PRICE" : status === "unsold" ? "UNSOLD" : "BASE PRICE"}</span></div></article>; })}{trackedLots.filter(({player:item,status}) => status === lotTab && (playerPoolFilter === "All" || item.role === playerPoolFilter) && (item.name + " " + item.country + " " + item.role).toLowerCase().includes(playerPoolSearch.trim().toLowerCase())).length === 0 && <p className="rounded-xl border border-dashed border-white/10 py-10 text-center text-xs text-muted">No players in this section match your filters.</p>}</div>
                </div>
              )}
              {infoTab === "activity" && (
                <div>
                  <div className="mb-4 flex items-center justify-between"><div><p className="eyebrow">LIVE FEED</p><h4 className="h-display mt-1 text-xl">The bidding war</h4></div><span className="chip">{data.bids.length} bids</span></div>
                  <div className="space-y-2">{data.bids.slice(0, 12).map((bid, index) => { const bidPlayer = data.players.find((item) => item.id === bid.playerId); const color = bid.teamColor || teamColor(bid.teamName); const isCurrent = bid.playerId === player?.id; return <div key={`${bid.playerId}-${bid.createdAt}-${index}`} className="relative overflow-hidden rounded-xl border border-white/[.07] bg-white/[.035] px-3 py-3"><span className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: color }} /><div className="flex items-center justify-between gap-3 pl-2"><div className="flex min-w-0 items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} /><div className="min-w-0"><p className="truncate text-xs font-black" style={{ color }}>{bid.teamName}</p><p className="truncate text-[11px] text-white/75">{isCurrent ? "raised the bid" : "bid"} for <b>{bidPlayer?.name ?? "a player"}</b></p><p className="text-[9px] text-muted">{isCurrent ? "LIVE BIDDING" : "EARLIER BID"}</p></div></div><b className="shrink-0 text-sm tabular-nums" style={{ color }}>{money(bid.amount, data.settings.budget)}</b></div></div>; })}{data.bids.length === 0 && <div className="rounded-xl border border-dashed border-white/10 px-4 py-12 text-center"><Activity className="mx-auto h-6 w-6 text-lavender/60" /><p className="mt-3 text-sm font-bold">No bids yet</p><p className="mt-1 text-xs text-muted">Every raise will appear here as the auction heats up.</p></div>}</div>
                </div>
              )}
              {infoTab === "squads" && (
                <div>
                  <div className="mb-4 flex flex-wrap items-end justify-between gap-2"><div><p className="eyebrow">FRANCHISE OVERVIEW</p><h4 className="h-display mt-1 text-xl">Every squad, side by side</h4></div><p className="text-xs text-muted">Live purse · signed players · team colours</p></div>
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{sortedMembers.map((member, index) => { const accent = member.teamColor || teamColor(member.teamName); const spent = member.squad.reduce((sum, pick) => sum + pick.price, 0); const isMine = member.id === data.myMemberId; return <article key={member.id} className={"auction-squad-card overflow-hidden rounded-2xl border " + (isMine ? "border-violet/45 bg-violet/[.07]" : "border-white/10 bg-white/[.025]")}>
                    <div className="flex items-center justify-between gap-2 border-b border-white/[.07] p-3" style={{ background: `linear-gradient(110deg, ${accent}18, transparent 75%)` }}>
                      <div className="flex min-w-0 items-center gap-2"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-black" style={{ backgroundColor: `${accent}25`, color: accent, border: `1px solid ${accent}66` }}>{member.teamName.slice(0,1).toUpperCase()}</span><div className="min-w-0"><p className="truncate text-sm font-black">{member.teamName}{isMine && <span className="ml-2 text-[9px] text-lavender">YOU</span>}</p><p className="truncate text-[10px] text-muted">{member.displayName}</p></div></div><div className="text-right"><p className="text-sm font-black tabular-nums" style={{ color: accent }}>{money(member.budgetRemaining, data.settings.budget)}</p><p className="text-[9px] uppercase tracking-wider text-muted">remaining</p></div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 p-3"><div className="rounded-lg bg-black/20 p-2"><p className="text-[9px] uppercase text-muted">Players</p><b className="text-sm">{member.squad.length}/{data.settings.squadSize}</b></div><div className="rounded-lg bg-black/20 p-2"><p className="text-[9px] uppercase text-muted">Spent</p><b className="text-sm">{money(spent, data.settings.budget)}</b></div><div className="rounded-lg bg-black/20 p-2"><p className="text-[9px] uppercase text-muted">Bat / Bowl</p><b className="text-sm">{roleCount(member,data.players,"bat")} / {roleCount(member,data.players,"bowl")}</b></div></div>
                    <div className="max-h-56 space-y-1 overflow-y-auto px-3 pb-3">{member.squad.map((pick, slot) => { const signed = data.players.find((item) => item.id === pick.playerId); return <div key={pick.playerId} className="flex items-center gap-2 rounded-lg bg-black/20 px-2.5 py-2"><span className="w-5 text-[9px] font-black text-muted">{String(slot+1).padStart(2,"0")}</span><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold">{signed?.name ?? "Player"}</p><p className="text-[9px] uppercase text-muted">{signed?.role ?? "Player"}</p></div><b className="shrink-0 text-xs" style={{ color: accent }}>{money(pick.price,data.settings.budget)}</b></div>; })}{member.squad.length === 0 && <p className="rounded-lg border border-dashed border-white/10 py-5 text-center text-xs text-muted">No players signed yet</p>}</div>
                  </article>; })}</div>
                </div>
              )}
              {infoTab === "managers" && (
                <div><div className="mb-4"><p className="eyebrow">LEAGUE MEMBERS</p><h4 className="h-display mt-1 text-xl">The managers</h4></div><div className="grid gap-2 sm:grid-cols-2">{sortedMembers.map((member, index) => { const accent = member.teamColor || teamColor(member.teamName); return <div key={member.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[.025] p-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-sm font-black" style={{ backgroundColor: `${accent}25`, color: accent, border: `1px solid ${accent}66` }}>{member.teamName.slice(0,1).toUpperCase()}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-black">{member.displayName}{member.id === data.myMemberId ? " · YOU" : ""}</p><p className="truncate text-xs text-muted">{member.teamName}{member.userId === data.hostId ? " · HOST" : ""}</p></div><div className="text-right"><p className="text-xs font-black" style={{ color: accent }}>{member.squad.length}/{data.settings.squadSize}</p><p className="text-[9px] text-muted">signed</p></div></div>; })}</div></div>
              )}
              {infoTab === "my-team" && (
                <div><div className="mb-4 flex items-end justify-between gap-3"><div><p className="eyebrow">FRANCHISE SETTINGS</p><h4 className="h-display mt-1 text-xl">Your team</h4><p className="mt-1 text-xs text-muted">{mine?.teamName} · {money(mine?.budgetRemaining ?? 0, data.settings.budget)} purse remaining</p></div><span className="chip">{mine?.squad.length ?? 0}/{data.settings.squadSize} signed</span></div>
                  <div className="grid gap-3 sm:grid-cols-2"><div className="rounded-2xl border border-white/10 bg-white/[.025] p-4"><p className="text-[10px] font-black uppercase tracking-widest text-muted">Team identity</p><p className="mt-1 text-xs text-muted">Choose a colour that represents your franchise.</p><div className="mt-4 flex flex-wrap gap-3">{TEAM_COLORS.map((color) => <button key={color} type="button" aria-label={`Choose team colour ${color}`} aria-pressed={(mine?.teamColor || teamColor(mine?.teamName ?? "")).toLowerCase() === color} disabled={colorBusy} onClick={async () => { setColorBusy(true); try { await call("/api/auction/" + code, { method: "POST", body: JSON.stringify({ action: "team-color", color }) }); await refresh(); } catch (e) { setError(e instanceof Error ? e.message : "Could not update team colour."); } finally { setColorBusy(false); } }} className="grid h-9 w-9 place-items-center rounded-full border-2 transition-transform hover:scale-110 disabled:opacity-50" style={{ backgroundColor: color, borderColor: (mine?.teamColor || teamColor(mine?.teamName ?? "")).toLowerCase() === color ? "#fff" : color }}>{(mine?.teamColor || teamColor(mine?.teamName ?? "")).toLowerCase() === color && <span className="text-xs font-black text-[#10131b]">✓</span>}</button>)}</div></div>
                    <div className="rounded-2xl border border-white/10 bg-white/[.025] p-4"><p className="text-[10px] font-black uppercase tracking-widest text-muted">Squad balance</p><div className="mt-3 grid grid-cols-2 gap-2">{[["BATTERS","bat"],["BOWLERS","bowl"],["ALL-ROUNDERS","all"],["KEEPERS","wicket"]].map(([label,role]) => <div key={role} className="rounded-xl bg-black/20 p-3"><p className="text-[9px] font-black tracking-widest text-muted">{label}</p><p className="h-display mt-1 text-2xl text-lavender">{mine ? roleCount(mine,data.players,role) : 0}</p></div>)}</div><div className="mt-4 flex justify-between text-xs"><span className="text-muted">Squad progress</span><b>{mine?.squad.length ?? 0}/{data.settings.squadSize}</b></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-black/30"><div className="progress-violet h-full rounded-full" style={{ width: Math.min(100,((mine?.squad.length ?? 0)/data.settings.squadSize)*100)+"%" }} /></div></div></div>
                  <div className="mt-3 rounded-2xl border border-white/10 bg-white/[.025] p-4"><p className="mb-3 text-[10px] font-black uppercase tracking-widest text-muted">Your signings</p><div className="grid gap-2 sm:grid-cols-2">{mine?.squad.map((pick,index) => { const signed=data.players.find((item)=>item.id===pick.playerId); return <div key={pick.playerId} className="flex items-center gap-2 rounded-lg bg-black/20 px-3 py-2"><span className="text-[9px] font-black text-muted">{String(index+1).padStart(2,"0")}</span><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold">{signed?.name ?? "Player"}</p><p className="text-[9px] uppercase text-muted">{signed?.role ?? "Player"}</p></div><b className="shrink-0 text-xs text-lavender">{money(pick.price,data.settings.budget)}</b></div>; })}{!mine?.squad.length && <p className="col-span-full py-6 text-center text-xs text-muted">Your signed players will appear here as the auction progresses.</p>}</div></div>
                </div>
              )}
            </div>
          </section>
        </section>

      )}



      {data.status === "live" && activeAuctionSection !== "auction" && (
        <div className="auction-live-dock" role="region" aria-label="Live auction controls">
          <div className="auction-live-dock-player"><span>LIVE NOW</span><strong>{player?.name ?? "Waiting for player"}</strong></div>
          <div className="auction-live-dock-metric"><span>BID</span><strong>{state.currentBid ? money(state.currentBid,data.settings.budget) : "—"}</strong></div>
          <div className="auction-live-dock-metric"><span>TIME</span><strong>{isPaused ? "Ⅱ" : remaining + "s"}</strong></div>
          <button type="button" disabled={busy || isPaused || remaining === 0 || !player || !mine || mine.squad.length >= data.settings.squadSize || mine.budgetRemaining < nextBid || leader?.id === data.myMemberId} onClick={() => action("bid",storedIncrement)}>{leader?.id === data.myMemberId ? "LEADING" : "BID " + money(nextBid,data.settings.budget)}</button>
        </div>
      )}
      {data.status === "live" && <nav className="auction-mobile-nav" aria-label="Auction sections">
        {([["auction","Live","Gavel"],["players","Players","Users"],["squads","Squads","Briefcase"],["activity","Activity","Activity"],["managers","Board","Trophy"]] as const).map(([tab,label,icon]) => { const Icon = icon === "Gavel" ? Gavel : icon === "Users" ? Users : icon === "Briefcase" ? BriefcaseBusiness : icon === "Activity" ? Activity : Trophy; const active = activeAuctionSection === tab; return <button key={tab} type="button" className={active ? "is-active" : ""} onClick={() => { setActiveAuctionSection(tab); if(tab === "auction") { window.scrollTo({top:0,behavior:"smooth"}); return; } setInfoTab(tab); document.getElementById("auction-league-hub")?.scrollIntoView({behavior:"smooth",block:"start"}); }}><Icon/><span>{label}</span></button>; })}
      </nav>}
      <footer className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[.07] bg-white/[.02] px-4 py-3 text-[10px] text-muted"><span className="flex items-center gap-2"><Clock3 className="h-3.5 w-3.5" /> Server-validated bidding · 10-second auto-close</span><span>Virtual in-game purse only · No cash prizes</span></footer>
    </div>
  );
}