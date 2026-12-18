import { describe, expect, it } from "vitest";
import { reservationStatus } from "@/lib/db/schema/reservations";
import { dayPassStatus } from "@/lib/db/schema/day-passes";
import { DomainError } from "@/lib/domain/errors";
import {
  assertDayPassTransition,
  assertReservationTransition,
  canTransitionDayPass,
  canTransitionReservation,
} from "@/lib/domain/state-machine";

const LEGAL_RESERVATION = new Set([
  "pending>confirmed",
  "pending>declined",
  "pending>cancelled",
  "confirmed>checked_in",
  "confirmed>cancelled",
  "confirmed>no_show",
  "checked_in>checked_out",
]);

describe("reservation state machine", () => {
  const all = reservationStatus.enumValues;

  it("covers exactly the seven statuses", () => {
    expect(all).toHaveLength(7);
  });

  for (const from of all) {
    for (const to of all) {
      const legal = LEGAL_RESERVATION.has(`${from}>${to}`);
      it(`${from} → ${to} is ${legal ? "legal" : "illegal"}`, () => {
        expect(canTransitionReservation(from, to)).toBe(legal);
        if (legal) {
          expect(() => assertReservationTransition(from, to)).not.toThrow();
        } else {
          expect(() => assertReservationTransition(from, to)).toThrowError(DomainError);
          try {
            assertReservationTransition(from, to);
          } catch (error) {
            expect((error as DomainError).code).toBe("INVALID_TRANSITION");
          }
        }
      });
    }
  }

  it("terminal statuses have no way out", () => {
    for (const terminal of ["declined", "cancelled", "checked_out", "no_show"] as const) {
      for (const to of all) expect(canTransitionReservation(terminal, to)).toBe(false);
    }
  });
});

const LEGAL_DAY_PASS = new Set([
  "pending>confirmed",
  "pending>declined",
  "pending>cancelled",
  "confirmed>used",
  "confirmed>cancelled",
]);

describe("day pass state machine", () => {
  for (const from of dayPassStatus.enumValues) {
    for (const to of dayPassStatus.enumValues) {
      const legal = LEGAL_DAY_PASS.has(`${from}>${to}`);
      it(`${from} → ${to} is ${legal ? "legal" : "illegal"}`, () => {
        expect(canTransitionDayPass(from, to)).toBe(legal);
        if (!legal) expect(() => assertDayPassTransition(from, to)).toThrowError(DomainError);
      });
    }
  }
});
