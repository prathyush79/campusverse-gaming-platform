import { count } from "drizzle-orm";
import { db } from "@/db";
import { colleges, departments } from "@/db/schema";

const DEFAULT_DEPARTMENTS = [
  "Computer Science",
  "Electrical Engineering",
  "Mechanical Engineering",
  "Civil Engineering",
  "Business & Management",
  "Sciences",
  "Arts & Humanities",
  "Medicine & Health",
  "Law",
];

/** Creates the launch college on first use. More colleges are added through /admin. */
export async function ensureSeed() {
  const [{ n }] = await db.select({ n: count() }).from(colleges);
  if (n > 0) return;
  const name = process.env.SEED_COLLEGE_NAME || "Campus University";
  const domain = (process.env.SEED_COLLEGE_DOMAIN || "campus.edu").toLowerCase();
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const [c] = await db
    .insert(colleges)
    .values({ name, slug, emailDomains: [domain] })
    .onConflictDoNothing()
    .returning();
  if (c) await db.insert(departments).values(DEFAULT_DEPARTMENTS.map((d) => ({ collegeId: c.id, name: d })));
}
