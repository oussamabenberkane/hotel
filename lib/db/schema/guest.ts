import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/**
 * One row per throttled attempt of the guest app (lookup, notes, cancellations, bad tokens).
 * `key` is a salted hash (IP or reference), never raw personal data. Old rows are pruned
 * opportunistically (lib/domain/throttle.ts).
 */
export const guestThrottle = pgTable(
  "guest_throttle",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bucket: text("bucket").notNull(),
    key: text("key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("guest_throttle_bucket_key_idx").on(table.bucket, table.key, table.createdAt)],
);
