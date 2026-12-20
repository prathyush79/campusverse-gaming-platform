import { notFound } from "next/navigation";
import { ProfileView } from "@/components/ProfileView";
import { requireUser } from "@/lib/server/auth";
import { getProfile } from "@/lib/server/queries";

export const dynamic = "force-dynamic";

export default async function PlayerPage({ params }: { params: Promise<{ username: string }> }) {
  const me = await requireUser();
  const { username } = await params;
  const p = await getProfile(decodeURIComponent(username), me.collegeId);
  // Profiles are visible within a college (or to yourself / admins).
  if (!p || (p.u.collegeId !== me.collegeId && p.u.id !== me.id && me.role !== "admin")) notFound();
  return (
    <div className="rise">
      <ProfileView p={p} />
    </div>
  );
}
