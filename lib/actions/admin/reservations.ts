"use server";

import { requirePermission } from "@/lib/authz";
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
