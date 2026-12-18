import { index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";

/** Key/value store. Every key has a Zod schema in lib/domain/settings.ts. */
export const hotelSettings = pgTable("hotel_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Append-only trail of owner changes to settings and prices. `key` is a setting
 * key, or "room_type.price:<slug>" for a room-type price. Nothing updates or deletes these rows.
 */
export const settingsAudit = pgTable(
  "settings_audit",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    key: text("key").notNull(),
    oldValue: jsonb("old_value"),
    newValue: jsonb("new_value").notNull(),
    actorUserId: text("actor_user_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("settings_audit_created_idx").on(table.createdAt)],
);

export type SettingsAuditRow = typeof settingsAudit.$inferSelect;
