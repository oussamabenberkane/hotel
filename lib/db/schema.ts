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

export const bookingStatus = pgEnum("booking_status", [
  "pending",
  "confirmed",
  "declined",
  "cancelled",
]);

export const bookingRequests = pgTable(
  "booking_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    status: bookingStatus("status").notNull().default("pending"),
    fullName: text("full_name").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    checkIn: date("check_in", { mode: "string" }).notNull(),
    checkOut: date("check_out", { mode: "string" }).notNull(),
    adults: integer("adults").notNull(),
    children: integer("children").notNull().default(0),
    roomType: text("room_type"),
    message: text("message"),
    // Salted SHA-256 of the requester IP, used only for rate limiting (never the raw IP).
    ipHash: text("ip_hash"),
  },
  (table) => [index("booking_requests_ip_hash_created_at_idx").on(table.ipHash, table.createdAt)],
);

export type BookingRequest = typeof bookingRequests.$inferSelect;
export type NewBookingRequest = typeof bookingRequests.$inferInsert;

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
