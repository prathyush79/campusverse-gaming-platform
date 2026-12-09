import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { departments, users } from "@/db/schema";
import { AVATAR_IDS } from "@/lib/constants";
import { bad, readBody, str, withUser } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request) {
  return withUser(async (user) => {
    const b = await readBody(req);
    const patch: Partial<typeof users.$inferInsert> = {};
    if (b.displayName !== undefined) {
      const v = str(b.displayName, 30);
      if (v.length < 2) return bad("Display name is too short.");
      patch.displayName = v;
    }
    if (b.bio !== undefined) patch.bio = str(b.bio, 160);
    if (b.avatar !== undefined) {
      const a = str(b.avatar, 20);
      if (!AVATAR_IDS.includes(a)) return bad("Unknown avatar.");
      patch.avatar = a;
    }
    if (b.departmentId !== undefined) {
      const id = str(b.departmentId, 60);
      if (id) {
        const [d] = await db
          .select()
          .from(departments)
          .where(and(eq(departments.id, id), eq(departments.collegeId, user.collegeId ?? "")))
          .limit(1)
          .catch(() => []);
        if (!d) return bad("Department not found.");
        patch.departmentId = id;
      } else patch.departmentId = null;
    }
    if (Object.keys(patch).length) await db.update(users).set(patch).where(eq(users.id, user.id));
    return Response.json({ ok: true });
  });
}
