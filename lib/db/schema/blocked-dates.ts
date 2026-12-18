import { sql } from "drizzle-orm";
import { check, date, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/**
 * Dates the hotel does not take requests for (closures, full dates).
 * Both ends are inclusive. `reason` is for the hotel only and never shown to visitors.
 */
export const blockedDates = pgTable(
  "blocked_dates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }).notNull(),
    reason: text("reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("blocked_dates_range_idx").on(table.startDate, table.endDate),
    check("blocked_dates_range_check", sql`${table.endDate} >= ${table.startDate}`),
  ],
);

export type BlockedDate = typeof blockedDates.$inferSelect;
