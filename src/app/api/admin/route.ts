import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { colleges, departments, users } from "@/db/schema";
import { bad, readBody, str, withUser } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return withUser(async (admin) => {
    if (admin.role !== "admin" && admin.role !== "college_admin") return bad("Administrators only.", 403);
    const b = await readBody(req);
    const action = str(b.action, 30);

    if (action === "approve" || action === "reject") {
      const id = str(b.userId, 60);
      if (!/^[0-9a-f-]{36}$/i.test(id)) return bad("Unknown user.");
      const scope = admin.role === "admin" ? [] : [eq(users.collegeId, admin.collegeId ?? "")];
      const rows = await db
        .update(users)
        .set({ verification: action === "approve" ? "verified" : "rejected" })
        .where(and(eq(users.id, id), ...scope))
        .returning({ id: users.id });
      return rows.length ? Response.json({ ok: true }) : bad("User not found in your scope.", 404);
    }

    if (admin.role !== "admin") return bad("Platform administrators only.", 403);

    if (action === "addCollege") {
      const name = str(b.name, 80);
      if (name.length < 3) return bad("College name is too short.");
      const domains = str(b.domains, 300)
        .toLowerCase()
        .split(/[\s,]+/)
        .map((d) => d.replace(/^@/, ""))
        .filter(Boolean);
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      const [c] = await db.insert(colleges).values({ name, slug, emailDomains: domains }).onConflictDoNothing().returning();
      if (!c) return bad("A college with that name already exists.", 409);
      const depts = str(b.departments, 1000).split(",").map((d) => d.trim()).filter(Boolean);
      if (depts.length) await db.insert(departments).values(depts.map((d) => ({ collegeId: c.id, name: d.slice(0, 60) }))).onConflictDoNothing();
      return Response.json({ ok: true });
    }

    if (action === "addDepartment") {
      const collegeId = str(b.collegeId, 60);
      const name = str(b.name, 60);
      if (!name || !/^[0-9a-f-]{36}$/i.test(collegeId)) return bad("Provide a college and department name.");
      await db.insert(departments).values({ collegeId, name }).onConflictDoNothing();
      return Response.json({ ok: true });
    }
    return bad("Unknown action.");
  });
}
