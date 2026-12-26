import { notFound } from "next/navigation";
import { Lobby } from "@/components/Lobby";
import Link from "next/link";
import { getCurrentUser, isVerified } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

const COPY = {
  chess: { title: "CHESS", sub: "Full rules, server-checked moves, and rated play against your campus.", glyph: "\u265E\uFE0E", tone: "bg-forest border-forest-2" },
  cricket: { title: "HAND CRICKET", sub: "Pick 1–6 each ball. Match the bowler and you’re out. One wicket, your overs.", glyph: "🏏", tone: "border-line" },
} as const;

export default async function PlayLobby({ params }: { params: Promise<{ game: string }> }) {
  const { game } = await params;
  if (game !== "chess" && game !== "cricket") notFound();
  const user = await getCurrentUser();
  const c = COPY[game];
  return (
    <div className="space-y-6 rise">
      <div className={`relative overflow-hidden rounded-3xl border p-6 ${c.tone}`} style={game === "cricket" ? { background: "#16152b" } : undefined}>
        <span className="absolute -right-2 -top-6 select-none text-[9rem] leading-none opacity-15">{c.glyph}</span>
        <h1 className="h-display text-4xl">{c.title}</h1>
        <p className="mt-2 max-w-sm text-white/70">{c.sub}</p>
      </div>
      {game === "cricket" && <Link href="/auction" className="glass-panel flex items-center gap-3 border-violet/30 transition hover:border-violet/60"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-violet/15 text-2xl">🏆</span><span className="min-w-0 flex-1"><span className="block font-black">FULL SQUAD MODE</span><span className="block text-sm text-muted">Build your XI in an auction, then challenge another team.</span></span><span className="text-xl text-lavender">→</span></Link>}\n      <Lobby game={game} verified={user ? isVerified(user) : false} authenticated={!!user} />
    </div>
  );
}
