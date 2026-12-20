import type { Metadata } from "next";
import { CommunityHub } from "@/components/CommunityHub";

export const metadata: Metadata = { title: "Community", description: "A place to catch up, share ideas and play with your community." };
export const dynamic = "force-dynamic";

export default function CommunityPage() {
  return <CommunityHub />;
}
