/**
 * Runs the committed Drizzle migrations before `next build`, on PRODUCTION builds only.
 *
 *  - VERCEL_ENV must be "production": preview builds and local builds never touch the database.
 *  - Uses DATABASE_URL_UNPOOLED (direct connection; migrations need it). Missing = build fails.
 *  - Any error fails the build, so a broken migration never ships a new version.
 *  - Safe to re-run: Drizzle records applied migrations in drizzle.__drizzle_migrations and
 *    applies only the new ones; a Postgres advisory lock serialises two concurrent builds.
 *  - To disable: set SKIP_MIGRATIONS=1 in the Vercel project (Production) and redeploy.
 */
import nextEnv from "@next/env";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

nextEnv.loadEnvConfig(process.cwd(), false);

if (process.env.VERCEL_ENV !== "production") {
  console.log(`migrate-on-deploy: VERCEL_ENV=${process.env.VERCEL_ENV ?? "(unset)"}, skipped.`);
  process.exit(0);
}
if (process.env.SKIP_MIGRATIONS === "1") {
  console.log("migrate-on-deploy: SKIP_MIGRATIONS=1, skipped.");
  process.exit(0);
}

const url = process.env.DATABASE_URL_UNPOOLED;
if (!url) {
  console.error(
    "migrate-on-deploy: DATABASE_URL_UNPOOLED is not set; refusing to build without migrating.",
  );
  process.exit(1);
}

// Same sslmode handling as lib/db/index.ts.
let connectionString = url;
try {
  const parsed = new URL(url);
  if (parsed.searchParams.get("sslmode") === "require") {
    parsed.searchParams.set("sslmode", "verify-full");
    connectionString = parsed.toString();
  }
} catch {
  // leave it to pg to report
}

const LOCK_KEY = 727_001; // arbitrary app-wide constant
const pool = new pg.Pool({ connectionString, max: 1 });
try {
  const client = await pool.connect();
  try {
    await client.query("SELECT pg_advisory_lock($1)", [LOCK_KEY]);
    await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
    console.log("migrate-on-deploy: migrations up to date.");
  } finally {
    await client.query("SELECT pg_advisory_unlock($1)", [LOCK_KEY]).catch(() => undefined);
    client.release();
  }
} catch (error) {
  console.error("migrate-on-deploy: FAILED:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
