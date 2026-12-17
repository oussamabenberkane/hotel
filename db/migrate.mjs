import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required");
const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: true } });
await client.connect();
try {
  const directory = join(dirname(fileURLToPath(import.meta.url)), "migrations");
  await client.query("create table if not exists schema_migrations (version text primary key, applied_at timestamptz not null default now())");
  for (const name of readdirSync(directory).filter((x) => /^\d+_.+\.sql$/.test(x)).sort()) {
    const version = name.slice(0, -4);
    const applied = await client.query("select 1 from schema_migrations where version = $1", [version]);
    if (applied.rowCount) continue;
    await client.query(readFileSync(join(directory, name), "utf8"));
    console.log(`Applied ${version}`);
  }
} finally { await client.end(); }
