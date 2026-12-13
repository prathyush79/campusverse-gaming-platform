import type { Metadata } from "next";
import { CommunityHub } from "@/components/CommunityHub";

export const metadata: Metadata = { title: "Events", description: "Discover campus events, tournaments and community gatherings on FIASCO." };
export const dynamic = "force-dynamic";

export default function EventsPage() {
  return <CommunityHub initialSection="Events" />;
}
