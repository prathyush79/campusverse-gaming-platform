import type { Metadata } from "next";
import { requireUser } from "@/lib/server/auth";
import { AuctionRoom } from "@/components/AuctionRoom";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Live Auction · FIASCO" };
export default async function AuctionRoomPage({ params }: { params: Promise<{ code: string }> }) {
  await requireUser();
  const { code } = await params;
  return <AuctionRoom code={code.toUpperCase()} />;
}
