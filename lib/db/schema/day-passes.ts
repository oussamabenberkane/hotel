import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";

export const dayPassStatus = pgEnum("day_pass_status", [
  "pending",
  "confirmed",
  "declined",
  "cancelled",
  "used",
]);
export type DayPassStatus = (typeof dayPassStatus.enumValues)[number];

export const dayPassRequests = pgTable(
  "day_pass_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** AQP-YYYY-NNNN */
    reference: text("reference").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    status: dayPassStatus("status").notNull().default("pending"),
    /** Local date (Africa/Algiers). */
    visitDate: date("visit_date", { mode: "string" }).notNull(),
    adults: integer("adults").notNull(),
    children: integer("children").notNull().default(0),
    fullName: text("full_name").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    message: text("message"),
    /** Integer DZD, computed from daypass.prices. */
    estimatedTotalDzd: integer("estimated_total_dzd").notNull(),
    handledBy: text("handled_by").references(() => user.id, { onDelete: "set null" }),
    ipHash: text("ip_hash"),
    // Guest access link, same model as reservations.
    accessNonce: text("access_nonce"),
    accessTokenHash: text("access_token_hash").unique(),
    accessExpiresAt: timestamp("access_expires_at", { withTimezone: true }),
  },
  (table) => [
    index("day_pass_requests_visit_status_idx").on(table.visitDate, table.status),
    index("day_pass_requests_ip_hash_created_at_idx").on(table.ipHash, table.createdAt),
    check("day_pass_requests_party_check", sql`${table.adults} >= 1 and ${table.children} >= 0`),
  ],
);

export type DayPassRequest = typeof dayPassRequests.$inferSelect;
export type NewDayPassRequest = typeof dayPassRequests.$inferInsert;
