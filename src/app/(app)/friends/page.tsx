import type { Metadata } from "next";
import { FriendsClient } from "@/components/FriendsClient";
import { isVerified, requireUser } from "@/lib/server/auth";
import { getFriends } from "@/lib/server/queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Friends" };

export default async function FriendsPage() {
  const user = await requireUser();
  const f = await getFriends(user);
  return (
    <div className="space-y-5 rise">
      <h1 className="h-display text-4xl">FRIENDS</h1>
      <FriendsClient verified={isVerified(user)} {...f} />
    </div>
  );
}
