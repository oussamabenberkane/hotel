"use server";

import { requirePermission } from "@/lib/authz";
import {
  addInternalNote,
  assignRooms,
  setReservationRoomType,
  transitionReservation,
  unassignRooms,
} from "@/lib/domain/reservations";
import {
  addNoteSchema,
  assignRoomsSchema,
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
