import { z } from "zod";
import { roomStatus } from "@/lib/db/schema/inventory";
import { reservationStatus } from "@/lib/db/schema/reservations";
import { isoDate } from "./booking";
import { dayPassStatus } from "@/lib/db/schema/day-passes";

const id = z.uuid();

export const transitionReservationSchema = z.object({
  id,
  to: z.enum(reservationStatus.enumValues),
  note: z.string().trim().max(1000).optional(),
  quotedTotalDzd: z.number().int().min(0).max(100_000_000).optional(),
  roomIds: z.array(id).max(20).optional(),
  autoAssign: z.boolean().optional(),
});

export const assignRoomsSchema = z.object({
  reservationId: id,
  roomIds: z.array(id).min(1).max(20),
});
export const addNoteSchema = z.object({
  reservationId: id,
  note: z.string().trim().min(1).max(1000),
});
export const setReservationRoomTypeSchema = z.object({ reservationId: id, roomTypeId: id });
export const moveRoomSchema = z.object({
  reservationId: id,
  fromRoomId: id,
  toRoomId: id,
  effectiveDate: isoDate,
  reason: z.string().trim().min(1).max(500),
});
export const earlyCheckOutSchema = z.object({
  id,
  note: z.string().trim().max(1000).optional(),
});
export const createStaffReservationSchema = z
  .object({
    source: z.enum(["phone", "walk_in"]),
    status: z.enum(["pending", "confirmed", "checked_in"]),
    fullName: z.string().trim().min(2).max(120),
    /** Optional for staff-created reservations: stored as "" and notify() skips the guest. */
    email: z
      .string()
      .trim()
      .max(254)
      .pipe(z.union([z.literal(""), z.email()]))
      .default(""),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[\d\s().-]{8,20}$/),
    checkIn: isoDate,
    checkOut: isoDate,
    adults: z.number().int().min(1).max(10),
    children: z.number().int().min(0).max(10).default(0),
    message: z.string().trim().max(1000).optional(),
    /** Required unless the request is left pending (the type can be chosen when confirming). */
    roomTypeId: id.optional(),
    roomsCount: z.number().int().min(1).max(20).default(1),
    roomIds: z.array(id).max(20).optional(),
    autoAssign: z.boolean().optional(),
    quotedTotalDzd: z.number().int().min(0).max(100_000_000).optional(),
  })
  .refine((v) => v.checkOut > v.checkIn, { path: ["checkOut"], message: "Départ après arrivée." })
  .refine((v) => v.status === "pending" || v.roomTypeId, {
    path: ["roomTypeId"],
    message: "Choisissez un type de chambre.",
  });
export const transitionDayPassSchema = z.object({ id, to: z.enum(dayPassStatus.enumValues) });
export const setRoomStatusSchema = z.object({ roomId: id, status: z.enum(roomStatus.enumValues) });

export const roomTypeSchema = z.object({
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug : minuscules, chiffres et tirets."),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).default(""),
  maxGuests: z.number().int().min(1).max(20),
  basePriceDzd: z.number().int().min(0).max(100_000_000),
  amenities: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(1000).default(0),
});
export const updateRoomTypeSchema = z.object({ id, patch: roomTypeSchema.partial() });

export const roomSchema = z.object({
  roomTypeId: id,
  number: z.string().trim().min(1).max(10),
  floor: z.number().int().min(-5).max(100),
  isActive: z.boolean().default(true),
});
export const updateRoomSchema = z.object({ id, patch: roomSchema.partial() });

export const setUserActiveSchema = z.object({
  userId: z.string().min(1).max(100),
  isActive: z.boolean(),
});
