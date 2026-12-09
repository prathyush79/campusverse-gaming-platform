import type { Metadata } from "next";
import { SoloChess } from "@/components/SoloChess";
import { COMPUTER_LEVEL_IDS } from "@/lib/constants";
import { getCurrentGuest, getCurrentUser } from "@/lib/server/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Chess vs Computer" };

export default async function SoloChessPage({ searchParams }: { searchParams: Promise<{ level?: string; color?: string; mode?: string; n?: string }> }) {
  const user = await getCurrentUser();
  const guest = user ? null : (await getCurrentGuest()) ?? { displayName: "Guest", avatar: "fox" };
  const sp = await searchParams;
  const level = COMPUTER_LEVEL_IDS.includes(sp.level ?? "") ? sp.level! : "medium";
  const color = sp.color === "b" ? "b" : "w";
  const mode = sp.mode === "practice" ? "practice" : "computer";
  return <SoloChess key={`${level}-${color}-${mode}-${sp.n ?? ""}`} level={level} color={color} mode={mode} meName={user?.displayName ?? guest!.displayName} meAvatar={user?.avatar ?? guest!.avatar} meRating={user?.chessRating ?? 0} />;
}
