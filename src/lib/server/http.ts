import { getCurrentUser } from "@/lib/server/auth";
import type { User } from "@/db/schema";

export const bad = (error: string, status = 400) => Response.json({ error }, { status });

export async function readBody(req: Request): Promise<Record<string, unknown>> {
  try {
    const b = await req.json();
    return b && typeof b === "object" ? (b as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function withUser(
  handler: (user: User) => Promise<Response>,
): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) return bad("Please sign in.", 401);
  try {
    return await handler(user);
  } catch (e) {
    if (e instanceof HttpError) return bad(e.message, e.status);
    console.error(e);
    return bad("Something went wrong.", 500);
  }
}

export class HttpError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
