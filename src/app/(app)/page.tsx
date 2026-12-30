import Link from "next/link";
import { ArrowRight, ArrowUpRight, Bell, Clock3, Gamepad2, Swords, Trophy, Users } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { QuickMatchButton } from "@/components/QuickMatchButton";
import { CommunityPreview } from "@/components/CommunityPreview";
import { getCurrentUser } from "@/lib/server/auth";
import { getFriends, getHome, getLeaderboard } from "@/lib/server/queries";

export const dynamic = "force-dynamic";

const games = [
  { title: "Chess", subtitle: "Think ahead", href: "/play/chess", icon: "♞", tone: "chess" },
  { title: "Cricket", subtitle: "Read the game", href: "/play/cricket", icon: "🏏", tone: "cricket" },
  { title: "Ludo", subtitle: "Roll. Race. Win.", href: "/solo/ludo", icon: "🎲", tone: "ludo" },
  { title: "Carrom", subtitle: "Aim for the pocket", href: "/solo/carrom", icon: "◉", tone: "carrom" },
];

function Brand() {
  return <Link href="/" className="flex items-center gap-2.5" aria-label="FIASCO home"><span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-fuchsia-500 to-violet-700 text-2xl font-black italic text-white shadow-lg shadow-violet-950/50">F</span><span className="text-[1.65rem] font-black italic tracking-[-.06em] text-white">FIASCO</span></Link>;
}
function SectionTitle({ title, href, icon }: { title: string; href: string; icon: React.ReactNode }) {
  return <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight">{icon}<span>{title}</span></h2><Link href={href} className="flex items-center gap-1 text-xs font-semibold text-violet-300">See all <ArrowUpRight size={15}/></Link></div>;
}
function GameTile({ game }: { game: typeof games[number] }) {
  return <Link href={game.href} className={`home-game home-game-${game.tone} group flex min-h-[142px] flex-col items-center justify-center gap-2 rounded-[1.35rem] border p-3 text-center transition duration-200 hover:-translate-y-1 hover:brightness-110`}>
    <span className="text-[3.6rem] leading-none drop-shadow-[0_8px_14px_rgba(0,0,0,.35)] transition group-hover:scale-110">{game.icon}</span>
    <span className="text-[.96rem] font-extrabold">{game.title}</span>
    <span className="text-[.68rem] text-white/65">{game.subtitle}</span>
  </Link>;
}
function GuestHome() {
  return <div className="home-screen space-y-7 pb-8">
    <header className="flex items-center justify-between"><Brand/><div className="flex gap-2"><Link href="/login" className="btn btn-ghost btn-sm">Log in</Link><Link href="/register" className="btn btn-primary btn-sm">Join</Link></div></header>
    <section className="home-hero relative overflow-hidden rounded-[2rem] px-5 py-8 sm:px-8 sm:py-10">
      <div className="home-hero-art" aria-hidden="true"><span>♛</span><span>🎮</span></div>
      <div className="relative z-10 max-w-[20rem]"><p className="eyebrow">YOUR PEOPLE. YOUR GAMES.</p><h1 className="mt-4 text-[2.65rem] font-black italic leading-[.98] tracking-[-.06em]">Play. Connect.<br/><span className="text-fuchsia-400">Compete.</span></h1><p className="mt-4 max-w-[15rem] text-sm leading-6 text-white/65">Your friends. Your games. All in one place.</p><Link href="/register" className="btn btn-primary mt-6 !min-h-12 !rounded-full px-6">Start Playing <ArrowRight size={18}/></Link></div>
    </section>
    <section><SectionTitle title="Games" href="/play" icon={<Gamepad2 className="text-fuchsia-400"/>}/><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{games.map(g=><GameTile key={g.title} game={g}/>)}</div></section>
    <section className="home-invite flex items-center gap-4 rounded-[1.5rem] p-4"><div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-violet-500/20 text-4xl">🏆</div><div className="min-w-0 flex-1"><h3 className="font-extrabold">Challenge a friend</h3><p className="mt-1 text-xs text-white/60">Create an account to start a match.</p></div><Link href="/register" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10"><ArrowRight/></Link></section>
    <CommunityPreview/>
  </div>;
}
function timeAgo(date: Date) { const mins = Math.max(1, Math.floor((Date.now()-new Date(date).getTime())/60000)); return mins < 60 ? `${mins}m ago` : mins < 1440 ? `${Math.floor(mins/60)}h ago` : `${Math.floor(mins/1440)}d ago`; }
export default async function HomePage({ searchParams }: { searchParams: Promise<{ verified?: string }> }) {
  const user = await getCurrentUser();
  if (!user) return <GuestHome/>;
  const { verified } = await searchParams;
  const [home, friendData] = await Promise.all([getHome(user), getFriends(user)]);
  const locked = user.verification !== "verified";
  const topPlayers = locked ? [] : await getLeaderboard(user, "chess").then(rows=>rows.slice(0,3));
  const friends = friendData.friends.slice(0,5);
  return <div className="home-screen space-y-7 pb-8">
    {verified === "1" && <p className="notice notice-success">Email verified — college features unlocked.</p>}
    {verified === "0" && <p className="notice notice-danger">That verification link is invalid or already used.</p>}
    <header className="flex items-center justify-between"><Brand/><div className="flex items-center gap-3"><Link href="/friends" aria-label="Friend requests" className="relative grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/[.04]"><Bell size={21}/>{friendData.incoming.length+home.incoming.length>0&&<span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-[#0a0612]"/>}</Link><Link href="/profile" className="rounded-full ring-2 ring-violet-500/60 ring-offset-2 ring-offset-[#0a0612]"><Avatar id={user.avatar} size={42}/></Link></div></header>
    <section className="home-hero relative overflow-hidden rounded-[2rem] px-5 py-8 sm:px-8 sm:py-10">
      <div className="home-hero-art" aria-hidden="true"><span>♛</span><span>🎮</span></div>
      <div className="relative z-10 max-w-[21rem]"><p className="eyebrow">{user.displayName ? `WELCOME BACK, ${user.displayName.toUpperCase()}` : "WELCOME BACK"}</p><h1 className="mt-4 text-[2.65rem] font-black italic leading-[.98] tracking-[-.06em]">Play. Connect.<br/><span className="text-fuchsia-400">Compete.</span></h1><p className="mt-4 max-w-[15rem] text-sm leading-6 text-white/65">Your friends. Your games.<br/>All in one place.</p><Link href="/play" className="btn btn-primary mt-6 !min-h-12 !rounded-full px-6">Start Playing <ArrowRight size={18}/></Link></div>
    </section>
    <section><div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 text-sm font-bold"><span className="h-2.5 w-2.5 rounded-full bg-emerald-400"/> {friends.length} friends</h2><Link href="/friends" className="text-xs font-semibold text-violet-300">See all <ArrowUpRight className="inline" size={14}/></Link></div>{friends.length ? <div className="flex gap-4 overflow-x-auto pb-1">{friends.map(f=><Link href={`/player/${f.username}`} key={f.id} className="flex min-w-[4.4rem] flex-col items-center gap-1.5"><span className="rounded-full p-[2px] ring-2 ring-violet-500/70"><Avatar id={f.avatar} size={58}/></span><span className="max-w-[4.5rem] truncate text-[.68rem] text-white/65">{f.displayName}</span></Link>)}</div> : <Link href="/friends" className="block rounded-2xl border border-white/10 bg-white/[.035] p-4 text-sm text-white/60">Find friends and start playing together <ArrowRight className="ml-2 inline" size={15}/></Link>}</section>
    <section><SectionTitle title="Games" href="/play" icon={<Gamepad2 className="text-fuchsia-400"/>}/><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{games.map(g=><GameTile key={g.title} game={g}/>)}</div></section>
    {home.recent.length>0&&<section><SectionTitle title="Recently played" href="/history" icon={<Clock3 className="text-violet-400"/>}/><div className="space-y-2">{home.recent.slice(0,2).map(m=><div key={m.id} className="flex items-center gap-3 rounded-[1.35rem] border border-white/[.08] bg-white/[.035] p-3"><div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-900 to-fuchsia-950 text-4xl">{m.game==="chess"?"♛":"🏏"}</div><div className="min-w-0 flex-1"><p className="font-bold capitalize">{m.game}</p><p className="mt-1 truncate text-xs text-white/55">{m.outcome==="win"?"Won":m.outcome==="loss"?"Played":"Drew"} vs {m.opponent} · {timeAgo(m.finishedAt)}</p></div><Link href="/history" className="rounded-full bg-violet-500/15 px-3 py-2 text-xs font-bold text-violet-200">View <ArrowUpRight className="inline" size={13}/></Link></div>)}</div></section>}
    <section className="home-invite flex items-center gap-4 rounded-[1.5rem] p-4"><div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-violet-500/20 text-4xl">🏆</div><div className="min-w-0 flex-1"><h3 className="font-extrabold">Challenge a friend</h3><p className="mt-1 text-xs text-white/60">Send a match invite in one tap.</p></div><Link href="/friends" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10"><ArrowRight/></Link></section>
    <section className="home-invite rounded-[1.5rem] p-4"><div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 font-extrabold"><Trophy size={18} className="text-amber-300"/> Top players</h2><Link href="/leaderboard" className="text-xs font-semibold text-violet-300">Rankings <ArrowUpRight className="inline" size={14}/></Link></div>{locked?<p className="text-sm text-white/55">Verify your account to unlock ranked leaderboards.</p>:topPlayers.length?topPlayers.map((p,i)=><div key={p.id} className="flex items-center gap-3 border-t border-white/[.07] py-2"><span className="w-5 text-sm font-black text-violet-300">{i+1}</span><Avatar id={p.avatar} size={32}/><span className="flex-1 truncate text-sm font-semibold">{p.displayName}</span><span className="text-sm font-bold text-violet-200">{p.rating}</span></div>):<p className="text-sm text-white/55">No ranked players yet.</p>}</section>
    <CommunityPreview/>
  </div>;
}
