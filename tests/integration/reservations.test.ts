import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { hasTestDatabase, makeActor, makePending, makeRoomType, resetDatabase } from "./helpers";
import type { Actor } from "@/lib/domain/actor";

describe("reservations (database)", { skip: !hasTestDatabase }, () => {
  let owner: Actor;

  beforeAll(async () => {
    await resetDatabase();
    owner = await makeActor("owner");
  });

  afterAll(async () => {
    const { closeDb } = await import("@/lib/db");
    await closeDb();
  });

  it("concurrent confirmations of the last free room: exactly one succeeds", async () => {
    const { transitionReservation } = await import("@/lib/domain/reservations");
    // Many independent races at once, so the transactions really interleave.
    const rounds = await Promise.all(
      Array.from({ length: 12 }, async () => {
        const { type } = await makeRoomType(1);
        const a = await makePending(type.id);
        const b = await makePending(type.id);
        return Promise.allSettled([
          transitionReservation(a.id, "confirmed", owner),
          transitionReservation(b.id, "confirmed", owner),
        ]);
      }),
    );
    for (const results of rounds) {
      const fulfilled = results.filter((r) => r.status === "fulfilled");
      const rejected = results.filter((r) => r.status === "rejected");
      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect((rejected[0] as PromiseRejectedResult).reason).toMatchObject({
        code: "NO_AVAILABILITY",
      });
    }
  });

  it("with N rooms and 2N concurrent requests, exactly N confirmations succeed", async () => {
    const { transitionReservation } = await import("@/lib/domain/reservations");
    const { type } = await makeRoomType(3);
    const pending = await Promise.all(Array.from({ length: 6 }, () => makePending(type.id)));
    const results = await Promise.allSettled(
      pending.map((r) => transitionReservation(r.id, "confirmed", owner)),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(3);
  });

  it("the same reservation confirmed twice concurrently succeeds once", async () => {
    const { transitionReservation } = await import("@/lib/domain/reservations");
    const { type } = await makeRoomType(2);
    const r = await makePending(type.id);
    const results = await Promise.allSettled([
      transitionReservation(r.id, "confirmed", owner),
      transitionReservation(r.id, "confirmed", owner),
    ]);
    expect(results.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    const failure = results.find((x) => x.status === "rejected") as PromiseRejectedResult;
    expect(failure.reason).toMatchObject({ code: "INVALID_TRANSITION" });
  });

  it("same-day turnover: a stay may start the day the previous one ends", async () => {
    const { transitionReservation } = await import("@/lib/domain/reservations");
    const { type } = await makeRoomType(1);
    const first = await makePending(type.id, "2030-08-01", "2030-08-05");
    const second = await makePending(type.id, "2030-08-05", "2030-08-08");
    await transitionReservation(first.id, "confirmed", owner, null, { autoAssign: true });
    await expect(
      transitionReservation(second.id, "confirmed", owner, null, { autoAssign: true }),
    ).resolves.toMatchObject({ status: "confirmed" });
  });

  it("stores the quote in integer DZD (nightly × nights × rooms)", async () => {
    const { transitionReservation } = await import("@/lib/domain/reservations");
    const { type } = await makeRoomType(2);
    const r = await makePending(type.id, "2030-09-01", "2030-09-04", 2); // 3 nights, 2 rooms
    const confirmed = await transitionReservation(r.id, "confirmed", owner);
    expect(confirmed.quotedTotalDzd).toBe(10_000 * 3 * 2);
  });

  it("a confirmed reservation without assigned rooms still consumes availability", async () => {
    const { transitionReservation } = await import("@/lib/domain/reservations");
    const { loadAvailability } = await import("@/lib/domain/inventory-availability");
    const { getDb } = await import("@/lib/db");
    const { type } = await makeRoomType(2);
    const r = await makePending(type.id, "2030-10-01", "2030-10-03");
    await transitionReservation(r.id, "confirmed", owner);
    const availability = await loadAvailability(getDb(), type.id, "2030-10-01", "2030-10-03");
    expect(availability.freeUnits).toBe(1);
  });

  it("pending requests do not block availability but are counted", async () => {
    const { loadAvailability } = await import("@/lib/domain/inventory-availability");
    const { getDb } = await import("@/lib/db");
    const { type } = await makeRoomType(1);
    await makePending(type.id, "2030-11-01", "2030-11-03");
    await makePending(type.id, "2030-11-02", "2030-11-04");
    const availability = await loadAvailability(getDb(), type.id, "2030-11-01", "2030-11-04");
    expect(availability.freeUnits).toBe(1);
    expect(availability.pendingOverlapping).toBe(2);
  });

  it("rooms in maintenance are not sellable", async () => {
    const { transitionReservation } = await import("@/lib/domain/reservations");
    const { setRoomStatus } = await import("@/lib/domain/inventory-admin");
    const { type, rooms } = await makeRoomType(1);
    await setRoomStatus(rooms[0]!.id, "maintenance");
    const r = await makePending(type.id);
    await expect(transitionReservation(r.id, "confirmed", owner)).rejects.toMatchObject({
      code: "NO_AVAILABILITY",
    });
  });

  it("check-in needs every room assigned; cancel releases the rooms", async () => {
    const { transitionReservation, assignRooms } = await import("@/lib/domain/reservations");
    const { getDb } = await import("@/lib/db");
    const { reservationRooms } = await import("@/lib/db/schema");
    const { type, rooms } = await makeRoomType(2);
    const r = await makePending(type.id, "2031-01-10", "2031-01-12");
    await transitionReservation(r.id, "confirmed", owner);

    await expect(transitionReservation(r.id, "checked_in", owner)).rejects.toMatchObject({
      code: "ROOMS_NOT_ASSIGNED",
    });
    await assignRooms(r.id, [rooms[0]!.id], owner);
    const checkedIn = await transitionReservation(r.id, "checked_in", owner);
    expect(checkedIn.status).toBe("checked_in");

    const other = await makePending(type.id, "2031-02-01", "2031-02-03");
    await transitionReservation(other.id, "confirmed", owner, null, { autoAssign: true });
    await transitionReservation(other.id, "cancelled", owner, "annulé");
    const holds = await getDb()
      .select()
      .from(reservationRooms)
      .where(eq(reservationRooms.reservationId, other.id));
    expect(holds.length).toBe(1);
    expect(holds.every((h) => h.active === false)).toBe(true);
  });

  it("illegal transitions throw and write nothing", async () => {
    const { transitionReservation } = await import("@/lib/domain/reservations");
    const { getDb } = await import("@/lib/db");
    const { reservationEvents } = await import("@/lib/db/schema");
    const { type } = await makeRoomType(1);
    const r = await makePending(type.id);
    await expect(transitionReservation(r.id, "checked_out", owner)).rejects.toMatchObject({
      code: "INVALID_TRANSITION",
    });
    const events = await getDb()
      .select()
      .from(reservationEvents)
      .where(eq(reservationEvents.reservationId, r.id));
    expect(events.map((e) => e.type)).toEqual(["created"]);
  });

  it("every transition writes an audit event, and events are append-only", async () => {
    const { transitionReservation } = await import("@/lib/domain/reservations");
    const { getDb } = await import("@/lib/db");
    const { reservationEvents } = await import("@/lib/db/schema");
    const { type } = await makeRoomType(1);
    const r = await makePending(type.id);
    await transitionReservation(r.id, "declined", owner, "complet");
    const events = await getDb()
      .select()
      .from(reservationEvents)
      .where(eq(reservationEvents.reservationId, r.id));
    expect(events.map((e) => [e.type, e.fromStatus, e.toStatus, e.note, e.actorUserId])).toEqual([
      ["created", null, "pending", null, null],
      ["status_changed", "pending", "declined", "complet", owner.id],
    ]);
    await expect(
      getDb()
        .update(reservationEvents)
        .set({ note: "x" })
        .where(eq(reservationEvents.id, events[0]!.id)),
    ).rejects.toThrow();
    await expect(
      getDb().delete(reservationEvents).where(eq(reservationEvents.id, events[0]!.id)),
    ).rejects.toThrow();
  });

  it("generates unique references under concurrency (AQH-YYYY-NNNN)", async () => {
    const created = await Promise.all(Array.from({ length: 12 }, () => makePending(null)));
    const refs = created.map((r) => r.reference);
    expect(new Set(refs).size).toBe(12);
    for (const ref of refs) expect(ref).toMatch(/^AQH-\d{4}-\d{4}$/);
  });

  it("the exclusion constraint rejects overlapping room assignment", async () => {
    const { getDb } = await import("@/lib/db");
    const { reservationRooms } = await import("@/lib/db/schema");
    const { pgErrorCode } = await import("@/lib/domain/errors");
    const db = getDb();
    const { type, rooms } = await makeRoomType(1);
    const a = await makePending(type.id, "2032-03-01", "2032-03-05");
    const b = await makePending(type.id, "2032-03-04", "2032-03-08");
    const c = await makePending(type.id, "2032-03-05", "2032-03-08");
    const stay = (from: string, to: string) => sql`daterange(${from}::date, ${to}::date, '[)')`;
    const room = rooms[0]!;

    await db
      .insert(reservationRooms)
      .values({ reservationId: a.id, roomId: room.id, stay: stay("2032-03-01", "2032-03-05") });

    // Overlap: rejected by Postgres itself (23P01 exclusion_violation).
    const overlap = db
      .insert(reservationRooms)
      .values({ reservationId: b.id, roomId: room.id, stay: stay("2032-03-04", "2032-03-08") });
    await expect(overlap).rejects.toSatisfy((e: unknown) => pgErrorCode(e) === "23P01");

    // Same-day turnover: allowed.
    await expect(
      db
        .insert(reservationRooms)
        .values({ reservationId: c.id, roomId: room.id, stay: stay("2032-03-05", "2032-03-08") }),
    ).resolves.toBeDefined();

    // Released (inactive) holds do not count.
    await db
      .update(reservationRooms)
      .set({ active: false })
      .where(eq(reservationRooms.reservationId, a.id));
    await expect(
      db
        .insert(reservationRooms)
        .values({ reservationId: b.id, roomId: room.id, stay: stay("2032-03-01", "2032-03-05") }),
    ).resolves.toBeDefined();
  });

  it("concurrent assignment of the same room to two reservations: one wins", async () => {
    const { transitionReservation, assignRooms } = await import("@/lib/domain/reservations");
    const { type, rooms } = await makeRoomType(2);
    const a = await makePending(type.id, "2033-05-01", "2033-05-05");
    const b = await makePending(type.id, "2033-05-02", "2033-05-04");
    await transitionReservation(a.id, "confirmed", owner);
    await transitionReservation(b.id, "confirmed", owner);
    const results = await Promise.allSettled([
      assignRooms(a.id, [rooms[0]!.id], owner),
      assignRooms(b.id, [rooms[0]!.id], owner),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(
      (results.find((r) => r.status === "rejected") as PromiseRejectedResult).reason,
    ).toMatchObject({
      code: "ROOM_CONFLICT",
    });
  });
});
