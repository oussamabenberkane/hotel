"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/authz";
import { getDb } from "@/lib/db";
import { DomainError } from "@/lib/domain/errors";
import { loadAvailability } from "@/lib/domain/inventory-availability";
import { isoDate } from "@/lib/validation/booking";
import {
  addInternalNote,
  assignRooms,
  createReservationByStaff,
  moveRoom,
  setReservationRoomType,
  transitionReservation,
  unassignRooms,
} from "@/lib/domain/reservations";
import {
  addNoteSchema,
  assignRoomsSchema,
  createStaffReservationSchema,
  earlyCheckOutSchema,
  moveRoomSchema,
  setReservationRoomTypeSchema,
  transitionReservationSchema,
} from "@/lib/validation/admin";
import { runAction } from "./result";

/** confirm / decline / cancel / check-in / check-out / no-show: every change goes through the state machine. */
export async function transitionReservationAction(input: unknown) {
  return runAction(async () => {
    const actor = await requirePermission("reservations.handle");
    const { id, to, note, ...options } = transitionReservationSchema.parse(input);
    const row = await transitionReservation(id, to, actor, note, options);
    return { id: row.id, status: row.status, quotedTotalDzd: row.quotedTotalDzd };
  });
}

export async function assignRoomsAction(input: unknown) {
  return runAction(async () => {
    const actor = await requirePermission("reservations.handle");
    const { reservationId, roomIds } = assignRoomsSchema.parse(input);
    await assignRooms(reservationId, roomIds, actor);
  });
}

export async function unassignRoomsAction(input: unknown) {
  return runAction(async () => {
    const actor = await requirePermission("reservations.handle");
    const { reservationId, roomIds } = assignRoomsSchema.parse(input);
    await unassignRooms(reservationId, roomIds, actor);
  });
}

export async function addInternalNoteAction(input: unknown) {
  return runAction(async () => {
    const actor = await requirePermission("reservations.notes");
    const { reservationId, note } = addNoteSchema.parse(input);
    await addInternalNote(reservationId, note, actor);
  });
}

export async function setReservationRoomTypeAction(input: unknown) {
  return runAction(async () => {
    const actor = await requirePermission("reservations.handle");
    const { reservationId, roomTypeId } = setReservationRoomTypeSchema.parse(input);
    await setReservationRoomType(reservationId, roomTypeId, actor);
  });
}

/** Check-out; leaving before the planned date shortens the stay and frees the remaining nights. */
export async function earlyCheckOutAction(input: unknown) {
  return runAction(async () => {
    const actor = await requirePermission("reservations.handle");
    const { id, note } = earlyCheckOutSchema.parse(input);
    const row = await transitionReservation(id, "checked_out", actor, note);
    return { id: row.id, status: row.status, checkOut: row.checkOut };
  });
}

export async function moveRoomAction(input: unknown) {
  return runAction(async () => {
    const actor = await requirePermission("reservations.handle");
    const v = moveRoomSchema.parse(input);
    await moveRoom(v.reservationId, v.fromRoomId, v.toRoomId, v.effectiveDate, v.reason, actor);
  });
}

/** Phone booking (confirmed) or walk-in (checked in) entered by staff. */
export async function createReservationByStaffAction(input: unknown) {
  return runAction(async () => {
    const actor = await requirePermission("reservations.handle");
    const row = await createReservationByStaff(createStaffReservationSchema.parse(input), actor);
    return { id: row.id, reference: row.reference, status: row.status };
  });
}

const availabilityQuery = z.object({ roomTypeId: z.uuid(), checkIn: isoDate, checkOut: isoDate });

/** Read-only: free rooms of a type over a date range (staff form preview). */
export async function getAvailabilityAction(input: unknown) {
  return runAction(async () => {
    await requirePermission("reservations.view");
    const q = availabilityQuery.parse(input);
    if (q.checkOut <= q.checkIn) throw new DomainError("INVALID_INPUT", "Départ après arrivée.");
    const a = await loadAvailability(getDb(), q.roomTypeId, q.checkIn, q.checkOut);
    return {
      freeUnits: a.freeUnits,
      pendingOverlapping: a.pendingOverlapping,
      freeRooms: a.freeRooms
        .map((r) => ({ id: r.id, number: r.number, floor: r.floor }))
        .toSorted((x, y) => x.number.localeCompare(y.number, "fr", { numeric: true })),
    };
  });
}
