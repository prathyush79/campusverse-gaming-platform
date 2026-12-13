import type { Metadata } from "next";
import { CommunityHub } from "@/components/CommunityHub";

export const metadata: Metadata = { title: "Community", description: "Join global, inter-college and campus conversations, polls, confessions and events on FIASCO." };
export const dynamic = "force-dynamic";

export default function CommunityPage() {
  return <CommunityHub />;
}
