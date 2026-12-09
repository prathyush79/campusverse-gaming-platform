import { asc } from "drizzle-orm";
import { db } from "@/db";
import { colleges, departments } from "@/db/schema";
import { ensureSeed } from "@/lib/server/seed";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureSeed();
  const cs = await db.select({ id: colleges.id, name: colleges.name, domains: colleges.emailDomains }).from(colleges).orderBy(asc(colleges.name));
  const ds = await db.select().from(departments).orderBy(asc(departments.name));
  return Response.json({
    colleges: cs.map((c) => ({
      id: c.id,
      name: c.name,
      domains: c.domains,
      departments: ds.filter((d) => d.collegeId === c.id).map((d) => ({ id: d.id, name: d.name })),
    })),
  });
}
