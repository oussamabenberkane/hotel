import { sql } from "drizzle-orm";
import type { DbOrTx } from "@/lib/db";
import { todayInAlgiers } from "@/lib/dates";

export type ReferenceKind = "AQH" | "AQP";

export function formatReference(kind: ReferenceKind, year: number, n: number): string {
  return `${kind}-${year}-${String(n).padStart(4, "0")}`;
}

/**
 * Next AQH-YYYY-NNNN / AQP-YYYY-NNNN. A single atomic upsert on
 * reference_counters: concurrent callers serialize on the counter row, so two
 * requests can never get the same number. Call it inside the transaction that
 * inserts the row, so a rolled-back insert does not burn a number.
 */
export async function nextReference(
  db: DbOrTx,
  kind: ReferenceKind,
  now: Date = new Date(),
): Promise<string> {
  const year = Number(todayInAlgiers(now).slice(0, 4));
  const result = await db.execute<{ last_value: number }>(sql`
    INSERT INTO reference_counters (kind, year, last_value) VALUES (${kind}, ${year}, 1)
    ON CONFLICT (kind, year) DO UPDATE SET last_value = reference_counters.last_value + 1
    RETURNING last_value`);
  const value = result.rows[0]?.last_value;
  if (value === undefined) throw new Error("reference counter returned no row");
  return formatReference(kind, year, value);
}
