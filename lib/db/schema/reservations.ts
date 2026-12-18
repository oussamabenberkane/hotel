import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  customType,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { roomTypes, rooms } from "./inventory";

/** Postgres daterange, always built as a half-open `[check_in, check_out)` range. */
export const daterange = customType<{ data: string }>({
  dataType() {
    return "daterange";
  },
});

export const reservationStatus = pgEnum("reservation_status", [
  "pending",
  "confirmed",
  "declined",
  "cancelled",
  "checked_in",
  "checked_out",
  "no_show",
]);
export type ReservationStatus = (typeof reservationStatus.enumValues)[number];

/** Where a reservation came from: the public form, a phone call, or a guest at the desk. */
export const reservationSource = pgEnum("reservation_source", ["web", "phone", "walk_in"]);
export type ReservationSource = (typeof reservationSource.enumValues)[number];

/** Renamed from `booking_requests` (rows preserved by migration 0002). */
export const reservations = pgTable(
  "reservations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** AQH-YYYY-NNNN, from `reference_counters` (see lib/domain/references.ts). */
    reference: text("reference").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    status: reservationStatus("status").notNull().default("pending"),
    source: reservationSource("source").notNull().default("web"),
    fullName: text("full_name").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    /** Local dates (Africa/Algiers). The stay occupies nights check_in … check_out − 1. */
    checkIn: date("check_in", { mode: "string" }).notNull(),
    checkOut: date("check_out", { mode: "string" }).notNull(),
    adults: integer("adults").notNull(),
    children: integer("children").notNull().default(0),
    roomTypeId: uuid("room_type_id").references(() => roomTypes.id, { onDelete: "restrict" }),
    roomsCount: integer("rooms_count").notNull().default(1),
    /** Integer DZD, set when the hotel confirms. */
    quotedTotalDzd: integer("quoted_total_dzd"),
    message: text("message"),
    internalNotes: text("internal_notes"),
    handledBy: text("handled_by").references(() => user.id, { onDelete: "set null" }),
    // Salted SHA-256 of the requester IP, used only for rate limiting (never the raw IP).
    ipHash: text("ip_hash"),
    // Guest access link (see lib/domain/guest-access.ts). The token itself is never stored:
    // only its SHA-256 (for lookup) and the random nonce it is derived from with a server secret.
    accessNonce: text("access_nonce"),
    accessTokenHash: text("access_token_hash").unique(),
    accessExpiresAt: timestamp("access_expires_at", { withTimezone: true }),
    /** Staff have read the guest notes up to this moment (null: never). */
    guestNotesSeenAt: timestamp("guest_notes_seen_at", { withTimezone: true }),
  },
  (table) => [
    index("reservations_ip_hash_created_at_idx").on(table.ipHash, table.createdAt),
    index("reservations_status_check_in_idx").on(table.status, table.checkIn),
    index("reservations_room_type_idx").on(table.roomTypeId),
    check("reservations_dates_check", sql`${table.checkOut} > ${table.checkIn}`),
    check("reservations_rooms_count_check", sql`${table.roomsCount} >= 1`),
    check(
      "reservations_quote_check",
      sql`${table.quotedTotalDzd} is null or ${table.quotedTotalDzd} >= 0`,
    ),
  ],
);

/**
 * Rooms held by a reservation. The EXCLUDE constraint
 *   EXCLUDE USING gist (room_id WITH =, stay WITH &&) WHERE (active)
 * lives in the SQL migration (Drizzle cannot express it): it makes a double
 * booking of one room impossible at the database level.
 */
export const reservationRooms = pgTable(
  "reservation_rooms",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reservationId: uuid("reservation_id")
      .notNull()
      .references(() => reservations.id, { onDelete: "cascade" }),
    roomId: uuid("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "restrict" }),
    stay: daterange("stay").notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("reservation_rooms_reservation_idx").on(table.reservationId),
    index("reservation_rooms_room_idx").on(table.roomId),
    uniqueIndex("reservation_rooms_active_unique")
      .on(table.reservationId, table.roomId)
      .where(sql`${table.active}`),
  ],
);

/** Append-only audit trail. Nothing updates or deletes these rows. */
export const reservationEvents = pgTable(
  "reservation_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reservationId: uuid("reservation_id")
      .notNull()
      .references(() => reservations.id, { onDelete: "restrict" }),
    actorUserId: text("actor_user_id").references(() => user.id, { onDelete: "set null" }),
    type: text("type").notNull(),
    fromStatus: text("from_status"),
    toStatus: text("to_status"),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("reservation_events_reservation_idx").on(table.reservationId, table.createdAt)],
);

/** One counter per (kind, year): safe, gap-free reference numbers via INSERT … ON CONFLICT. */
export const referenceCounters = pgTable(
  "reference_counters",
  {
    kind: text("kind").notNull(),
    year: integer("year").notNull(),
    lastValue: integer("last_value").notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.kind, table.year] })],
);

export type Reservation = typeof reservations.$inferSelect;
export type NewReservation = typeof reservations.$inferInsert;
export type ReservationRoom = typeof reservationRooms.$inferSelect;
export type ReservationEvent = typeof reservationEvents.$inferSelect;
