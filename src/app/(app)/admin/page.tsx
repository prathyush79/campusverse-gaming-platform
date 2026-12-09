import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { colleges, users } from "@/db/schema";
import { AdminClient } from "@/components/AdminClient";
import { requireUser } from "@/lib/server/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin" };

export default async function AdminPage() {
  const user = await requireUser();
  if (user.role !== "admin" && user.role !== "college_admin") notFound();
  const scope = user.role === "admin" ? undefined : eq(users.collegeId, user.collegeId ?? "");
  const pending = await db
    .select({ id: users.id, username: users.username, displayName: users.displayName, email: users.email, college: colleges.name, createdAt: users.createdAt })
    .from(users)
    .leftJoin(colleges, eq(colleges.id, users.collegeId))
    .where(and(eq(users.verification, "pending"), scope))
    .orderBy(asc(users.createdAt));
  const cs = await db
    .select({ id: colleges.id, name: colleges.name, domains: colleges.emailDomains, members: sql<number>`(select count(*)::int from users u where u.college_id = ${colleges.id})` })
    .from(colleges)
    .orderBy(asc(colleges.name));
  return (
    <div className="space-y-5 rise">
      <h1 className="h-display text-4xl">ADMIN</h1>
      <AdminClient
        isPlatformAdmin={user.role === "admin"}
        pending={pending.map((p) => ({ ...p, college: p.college ?? "—", createdAt: p.createdAt.toISOString() }))}
        colleges={cs}
      />
    </div>
  );
}
