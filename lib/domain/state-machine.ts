import type { DayPassStatus, ReservationStatus } from "@/lib/db/schema";
import { DomainError } from "./errors";

/**
 * The only legal reservation status changes. transitionReservation()
 * (lib/domain/reservations.ts) is the one function that applies them.
 */
export const RESERVATION_TRANSITIONS: Record<ReservationStatus, readonly ReservationStatus[]> = {
  pending: ["confirmed", "declined", "cancelled"],
  confirmed: ["checked_in", "cancelled", "no_show"],
  checked_in: ["checked_out"],
  declined: [],
  cancelled: [],
  checked_out: [],
  no_show: [],
};

/** Statuses that hold rooms (reservation_rooms.active = true). */
export const ROOM_HOLDING_STATUSES: readonly ReservationStatus[] = ["confirmed", "checked_in"];

/** Moving to one of these releases the reservation's rooms. */
export const ROOM_RELEASING_STATUSES: readonly ReservationStatus[] = [
  "declined",
  "cancelled",
  "no_show",
];

export const DAY_PASS_TRANSITIONS: Record<DayPassStatus, readonly DayPassStatus[]> = {
  pending: ["confirmed", "declined", "cancelled"],
  confirmed: ["used", "cancelled"],
  declined: [],
  cancelled: [],
  used: [],
};

/** Day-pass statuses that count against the daily capacity. */
export const CAPACITY_COUNTED_STATUSES: readonly DayPassStatus[] = ["confirmed", "used"];

export function canTransitionReservation(from: ReservationStatus, to: ReservationStatus): boolean {
  return RESERVATION_TRANSITIONS[from].includes(to);
}

export function assertReservationTransition(from: ReservationStatus, to: ReservationStatus): void {
  if (!canTransitionReservation(from, to)) {
    throw new DomainError("INVALID_TRANSITION", `Transition impossible : ${from} → ${to}.`);
  }
}

export function canTransitionDayPass(from: DayPassStatus, to: DayPassStatus): boolean {
  return DAY_PASS_TRANSITIONS[from].includes(to);
}

export function assertDayPassTransition(from: DayPassStatus, to: DayPassStatus): void {
  if (!canTransitionDayPass(from, to)) {
    throw new DomainError("INVALID_TRANSITION", `Transition impossible : ${from} → ${to}.`);
  }
}
