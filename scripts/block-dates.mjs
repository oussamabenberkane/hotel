/**
 * Blocks (or lists / unblocks) a range of dates on the reservation calendar.
 *
 *   node scripts/block-dates.mjs add 2026-08-10 2026-08-16 "Fermeture annuelle"
 *   node scripts/block-dates.mjs list
 *   node scripts/block-dates.mjs remove <id>
 *
 * Both dates are inclusive. Reads DATABASE_URL from .env.local / .env.
 * The public page refreshes within 5 minutes (cache revalidation).
 */
import nextEnv from "@next/env";
import pg from "pg";

nextEnv.loadEnvConfig(process.cwd());

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. See .env.example.");
  process.exit(1);
}
const pool = new pg.Pool({ connectionString: url, max: 1 });
const query = async (text, params = []) => (await pool.query(text, params)).rows;
const [command, ...args] = process.argv.slice(2);
const isDate = (value) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value ?? "") && !Number.isNaN(Date.parse(value));

if (command === "add") {
  const [start, end, reason] = args;
  if (!isDate(start) || !isDate(end) || end < start) {
    console.error('Usage: add <YYYY-MM-DD> <YYYY-MM-DD (>= start)> ["reason"]');
    process.exit(1);
  }
  const rows = await query(
    "INSERT INTO blocked_dates (start_date, end_date, reason) VALUES ($1, $2, $3) RETURNING id",
    [start, end, reason ?? null],
  );
  console.log(`Blocked ${start} → ${end} (id ${rows[0].id})`);
} else if (command === "list") {
  const rows = await query(
    "SELECT id, start_date::text AS start_date, end_date::text AS end_date, reason FROM blocked_dates ORDER BY start_date",
  );
  console.table(rows);
} else if (command === "remove") {
  const [id] = args;
  if (!id) {
    console.error("Usage: remove <id>");
    process.exit(1);
  }
  const rows = await query("DELETE FROM blocked_dates WHERE id = $1 RETURNING id", [id]);
  console.log(rows.length ? `Removed ${id}` : `No blocked range with id ${id}`);
} else {
  console.error("Commands: add <start> <end> [reason] | list | remove <id>");
  process.exit(1);
}

await pool.end();
