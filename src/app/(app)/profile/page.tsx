import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { departments } from "@/db/schema";
import { ProfileEditor } from "@/components/ProfileEditor";
import { ProfileView } from "@/components/ProfileView";
import { requireUser } from "@/lib/server/auth";
import { getProfile } from "@/lib/server/queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requireUser();
  const [p, depts] = await Promise.all([
    getProfile(user.username, user.collegeId),
    user.collegeId ? db.select().from(departments).where(eq(departments.collegeId, user.collegeId)).orderBy(asc(departments.name)) : Promise.resolve([]),
  ]);
  if (!p) return null;
  return (
    <div className="space-y-5 rise">
      <ProfileEditor
        initial={{ displayName: user.displayName, bio: user.bio, avatar: user.avatar, departmentId: user.departmentId ?? "" }}
        departments={depts.map((d) => ({ id: d.id, name: d.name }))}
      />
      <ProfileView p={p} showHistoryLinks />
    </div>
  );
}
