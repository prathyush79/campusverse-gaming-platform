import type { Metadata } from "next";
import { CommunityHub } from "@/components/CommunityHub";

export const metadata: Metadata = { title: "Community", description: "Campus discussions, polls, confessions and events." };
export const dynamic = "force-dynamic";

export default function CommunityPage() {
  return <CommunityHub />;
}
