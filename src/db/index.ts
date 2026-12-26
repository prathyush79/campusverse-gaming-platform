import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL || "postgresql://127.0.0.1:5432/campusverse";

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

// Supabase's session pooler has a small per-project connection limit.
// Vercel may run many serverless instances, so keep each warm instance to
// one connection and reuse its pool across requests.
export const pool =
  globalForDb.__arenaNextJsPostgresqlPool ??
  new Pool({
    connectionString: databaseUrl,
    max: 1,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
    allowExitOnIdle: true,
  });

// Cache the pool in every environment. Vercel reuses warm function instances,
// and without this each request/module instance can create another pool.
globalForDb.__arenaNextJsPostgresqlPool = pool;

export const db = drizzle(pool);
