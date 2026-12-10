import type { ReactNode } from "react";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { challenges, friendships } from "@/db/schema";
import { BottomNav, SideNav } from "@/components/Nav";
import { VerificationBanner } from "@/components/VerificationBanner";
import { getCurrentGuest, getCurrentUser } from "@/lib/server/auth";
import { getCollegeName } from "@/lib/server/queries";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) {
    const guest = (await getCurrentGuest()) ?? { displayName: "Guest", id: "guest-anonymous", avatar: "fox", expiresAt: Date.now() + 43_200_000 };
    return (
      <div className="mx-auto min-h-dvh max-w-[1400px]">
        <div className="min-w-0 pb-10">
          <div className="mx-auto w-full max-w-5xl px-4 pt-5 md:px-8 md:pt-8">{children}</div>
        </div>
        <p className="fixed bottom-3 right-4 z-30 rounded-full border border-lime/30 bg-ink/80 px-3 py-1 text-xs font-bold text-lime backdrop-blur">Playing as {guest.displayName}</p>
      </div>
    );
  }
  const [[a], [b]] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(friendships).where(and(eq(friendships.addresseeId, user.id), eq(friendships.status, "pending"))),
    db.select({ n: sql<number>`count(*)::int` }).from(challenges).where(and(eq(challenges.toUserId, user.id), eq(challenges.status, "pending"))),
  ]);
  const badge = (a?.n ?? 0) + (b?.n ?? 0);
  const college = await getCollegeName(user.collegeId);
  return (
    <div className="mx-auto flex min-h-dvh max-w-[1400px]">
      <SideNav badge={badge} admin={user.role === "admin" || user.role === "college_admin"} />
      <div className="min-w-0 flex-1 pb-28 md:pb-10">
        <div className="mx-auto w-full max-w-3xl px-4 pt-5 md:px-8 md:pt-8">
          {user.role !== "admin" && user.verification !== "verified" && <VerificationBanner status={user.verification} method={user.verifyMethod} college={college} />}
          {children}
        </div>
      </div>
      <BottomNav badge={badge} admin={user.role === "admin" || user.role === "college_admin"} />
    </div>
  );
}
