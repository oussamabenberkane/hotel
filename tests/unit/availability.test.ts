import { describe, expect, it } from "vitest";
import {
  computeAvailability,
  freeRooms,
  rangesOverlap,
  type Hold,
  type RoomLite,
} from "@/lib/domain/availability";

const room = (id: string, extra: Partial<RoomLite> = {}): RoomLite => ({
  id,
  isActive: true,
  status: "available",
  ...extra,
});
const hold = (roomId: string, from: string, to: string): Hold => ({ roomId, from, to });

describe("rangesOverlap (half-open)", () => {
  it("allows same-day turnover: leaving on D and arriving on D do not overlap", () => {
    expect(rangesOverlap("2026-07-01", "2026-07-05", "2026-07-05", "2026-07-08")).toBe(false);
    expect(rangesOverlap("2026-07-05", "2026-07-08", "2026-07-01", "2026-07-05")).toBe(false);
  });
  it("detects partial, containing and identical overlaps", () => {
    expect(rangesOverlap("2026-07-01", "2026-07-05", "2026-07-04", "2026-07-08")).toBe(true);
    expect(rangesOverlap("2026-07-01", "2026-07-10", "2026-07-03", "2026-07-04")).toBe(true);
    expect(rangesOverlap("2026-07-01", "2026-07-05", "2026-07-01", "2026-07-05")).toBe(true);
  });
  it("a one-night stay overlaps only that night", () => {
    expect(rangesOverlap("2026-07-01", "2026-07-02", "2026-07-02", "2026-07-03")).toBe(false);
    expect(rangesOverlap("2026-07-01", "2026-07-02", "2026-07-01", "2026-07-03")).toBe(true);
  });
});

describe("freeRooms", () => {
  const rooms = [room("a"), room("b"), room("c")];

  it("returns every sellable room when nothing is held", () => {
    expect(freeRooms(rooms, [], "2026-07-01", "2026-07-05").map((r) => r.id)).toEqual([
      "a",
      "b",
      "c",
    ]);
  });
  it("removes rooms held over an overlapping range", () => {
    const holds = [hold("a", "2026-07-03", "2026-07-06")];
    expect(freeRooms(rooms, holds, "2026-07-01", "2026-07-05").map((r) => r.id)).toEqual([
      "b",
      "c",
    ]);
  });
  it("keeps a room whose previous guest leaves the day the new guest arrives", () => {
    const holds = [hold("a", "2026-06-28", "2026-07-01")];
    expect(freeRooms(rooms, holds, "2026-07-01", "2026-07-05").map((r) => r.id)).toContain("a");
  });
  it("keeps a room whose next guest arrives the day the new guest leaves", () => {
    const holds = [hold("a", "2026-07-05", "2026-07-08")];
    expect(freeRooms(rooms, holds, "2026-07-01", "2026-07-05").map((r) => r.id)).toContain("a");
  });
  it("excludes rooms in maintenance and inactive rooms", () => {
    const set = [room("a", { status: "maintenance" }), room("b", { isActive: false }), room("c")];
    expect(freeRooms(set, [], "2026-07-01", "2026-07-05").map((r) => r.id)).toEqual(["c"]);
  });
  it("does not exclude rooms that are occupied/cleaning today (future dates are unaffected)", () => {
    const set = [room("a", { status: "occupied" }), room("b", { status: "cleaning" })];
    expect(freeRooms(set, [], "2026-09-01", "2026-09-03")).toHaveLength(2);
  });
  it("ignores holds on other dates", () => {
    const holds = [hold("a", "2026-08-01", "2026-08-10")];
    expect(freeRooms(rooms, holds, "2026-07-01", "2026-07-05")).toHaveLength(3);
  });
});

describe("computeAvailability", () => {
  const input = {
    rooms: [room("a"), room("b")],
    holds: [] as Hold[],
    unassignedUnits: 0,
    pendingOverlapping: 0,
    checkIn: "2026-07-01",
    checkOut: "2026-07-05",
  };

  it("counts free units", () => {
    expect(computeAvailability(input).freeUnits).toBe(2);
  });
  it("confirmed reservations without a room still consume a unit", () => {
    expect(computeAvailability({ ...input, unassignedUnits: 1 }).freeUnits).toBe(1);
    expect(computeAvailability({ ...input, unassignedUnits: 5 }).freeUnits).toBe(0);
  });
  it("pending requests never block, they are only reported", () => {
    const result = computeAvailability({ ...input, pendingOverlapping: 7 });
    expect(result.freeUnits).toBe(2);
    expect(result.pendingOverlapping).toBe(7);
  });
  it("is zero when every room is held or in maintenance", () => {
    const result = computeAvailability({
      ...input,
      rooms: [room("a"), room("b", { status: "maintenance" })],
      holds: [hold("a", "2026-07-02", "2026-07-03")],
    });
    expect(result.freeUnits).toBe(0);
  });
});
