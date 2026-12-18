import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

/**
 * Lazily creates the Drizzle client so the app (and `next build`) works
 * without DATABASE_URL; only code paths that actually hit the DB need it.
 *
 * node-postgres (not the Neon HTTP driver) because reservations need real
 * interactive transactions with row locks. Works with Neon's pooled string.
 */
export type Db = ReturnType<typeof createClient>;
/** A Drizzle handle: the client itself or the `tx` of a transaction. */
export type DbOrTx = Pick<Db, "select" | "insert" | "update" | "delete" | "execute">;

type Cache = { url: string; db: Db; pool: Pool };
const globalForDb = globalThis as unknown as { __aquaDb?: Cache };

function createClient(url: string) {
  const pool = new Pool({ connectionString: url, max: 5, idleTimeoutMillis: 10_000 });
  pool.on("error", (error) => console.error("pg pool error", error));
  return Object.assign(drizzle(pool, { schema }), { $pool: pool });
}

export function getDb(): Db {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set. See .env.example.");
  }
  const cached = globalForDb.__aquaDb;
  if (cached && cached.url === url) return cached.db;
  const db = createClient(url);
  globalForDb.__aquaDb = { url, db, pool: db.$pool };
  return db;
}

/** Closes the pool (scripts and tests). */
export async function closeDb(): Promise<void> {
  const cached = globalForDb.__aquaDb;
  globalForDb.__aquaDb = undefined;
  await cached?.pool.end();
}

export { schema };
