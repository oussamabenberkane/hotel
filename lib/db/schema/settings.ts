import { jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/** Key/value store. Every key has a Zod schema in lib/domain/settings.ts. */
export const hotelSettings = pgTable("hotel_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
