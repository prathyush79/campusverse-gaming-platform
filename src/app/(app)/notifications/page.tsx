import type { Metadata } from "next";
import { CommunityHub } from "@/components/CommunityHub";

export const metadata: Metadata = { title: "Notifications", description: "Your FIASCO likes, replies, event updates and announcements." };
export const dynamic = "force-dynamic";

export default function NotificationsPage() {
  return <CommunityHub initialSection="Notifications" />;
}
