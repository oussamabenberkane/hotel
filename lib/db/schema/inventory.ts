import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const roomTypes = pgTable(
  "room_types",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    maxGuests: integer("max_guests").notNull(),
    /** Per night, integer DZD. */
    basePriceDzd: integer("base_price_dzd").notNull(),
    amenities: text("amenities")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("room_types_max_guests_check", sql`${table.maxGuests} > 0`),
    check("room_types_price_check", sql`${table.basePriceDzd} >= 0`),
  ],
);

export const roomStatus = pgEnum("room_status", [
  "available",
  "occupied",
  "cleaning",
  "maintenance",
]);
export type RoomStatus = (typeof roomStatus.enumValues)[number];

export const rooms = pgTable(
  "rooms",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    roomTypeId: uuid("room_type_id")
      .notNull()
      .references(() => roomTypes.id, { onDelete: "restrict" }),
    number: text("number").notNull().unique(),
    floor: integer("floor").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    status: roomStatus("status").notNull().default("available"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("rooms_room_type_idx").on(table.roomTypeId)],
);

export type RoomType = typeof roomTypes.$inferSelect;
export type Room = typeof rooms.$inferSelect;
