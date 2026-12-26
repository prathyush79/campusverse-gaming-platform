import type { Metadata } from "next";
import { requireUser } from "@/lib/server/auth";
import { AuctionHome } from "@/components/AuctionHome";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Cricket Auction · FIASCO" };
export default async function AuctionPage() {
  await requireUser();
  return <AuctionHome />;
}
