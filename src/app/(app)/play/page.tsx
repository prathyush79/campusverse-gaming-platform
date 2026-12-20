import { GameCard } from "@/components/GameCard";
export const metadata = { title: "Games · FIASCO" };
export default function GamesPage() {
 return <div className="games-page space-y-6 rise"><header className="games-heading"><p className="eyebrow">THE PLAY ZONE</p><h1 className="h-display mt-2 text-4xl sm:text-5xl">Choose your game.</h1><p className="mt-2 text-sm text-white/60">Two games. Different ways to challenge yourself.</p></header>
 <div className="grid gap-3 sm:grid-cols-2">
 <GameCard title="CHESS" tag="Strategy · 1v1" description="Computer, friends, rooms and rated Quick Match." href="/play/chess" glyph="♞" tone="violet"/>
 <GameCard title="HAND CRICKET" tag="Mind games · 1–6" description="Outsmart your rival ball by ball." href="/play/cricket" glyph="🏏" tone="plum"/>
 </div></div>;
}