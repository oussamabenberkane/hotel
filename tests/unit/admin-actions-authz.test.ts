import { describe, expect, it, vi } from "vitest";

const domain = vi.hoisted(() => ({
  transitionReservation: vi.fn(),
  moveRoom: vi.fn(),
  createReservationByStaff: vi.fn(),
  setReservationRoomType: vi.fn(),
  assignRooms: vi.fn(),
  unassignRooms: vi.fn(),
  addInternalNote: vi.fn(),
}));
vi.mock("@/lib/domain/reservations", () => domain);
vi.mock("@/lib/session", () => ({ getSessionUser: async () => null }));

import {
  createReservationByStaffAction,
  earlyCheckOutAction,
  moveRoomAction,
  setReservationRoomTypeAction,
} from "@/lib/actions/admin/reservations";

const uuid = "11111111-1111-4111-8111-111111111111";

describe("new staff actions require a signed-in user", () => {
  it.each([
    ["earlyCheckOutAction", () => earlyCheckOutAction({ id: uuid })],
    [
      "moveRoomAction",
      () =>
        moveRoomAction({
          reservationId: uuid,
          fromRoomId: uuid,
          toRoomId: uuid,
          effectiveDate: "2030-01-01",
          reason: "x",
        }),
    ],
    [
      "createReservationByStaffAction",
      () => createReservationByStaffAction({ source: "phone", status: "confirmed" }),
    ],
    [
      "setReservationRoomTypeAction",
      () => setReservationRoomTypeAction({ reservationId: uuid, roomTypeId: uuid }),
    ],
  ])("%s → UNAUTHENTICATED, domain untouched", async (_name, run) => {
    await expect(run()).resolves.toMatchObject({ ok: false, code: "UNAUTHENTICATED" });
    for (const fn of Object.values(domain)) expect(fn).not.toHaveBeenCalled();
  });
});
