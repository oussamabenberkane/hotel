import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { hasTestDatabase, makeActor, makePending, makeRoomType, resetDatabase } from "./helpers";
import type { Actor } from "@/lib/domain/actor";

async function roomStatuses(ids: string[]) {
  const { getDb } = await import("@/lib/db");
  const { rooms } = await import("@/lib/db/schema");
  const rows = await getDb().select().from(rooms);
  return Object.fromEntries(rows.filter((r) => ids.includes(r.id)).map((r) => [r.id, r.status]));
}
async function eventTypes(reservationId: string) {
  const { getDb } = await import("@/lib/db");
  const { reservationEvents } = await import("@/lib/db/schema");
  const rows = await getDb()
    .select()
    .from(reservationEvents)
    .where(eq(reservationEvents.reservationId, reservationId));
  return rows.map((r) => r.type);
}

describe("staff domain rules (database)", { skip: !hasTestDatabase }, () => {
  let owner: Actor;

  beforeAll(async () => {
    await resetDatabase();
    owner = await makeActor("owner");
  });
  afterAll(async () => {
    const { closeDb } = await import("@/lib/db");
    await closeDb();
  });

  it("check-in marks rooms occupied, check-out marks them cleaning", async () => {
    const { transitionReservation } = await import("@/lib/domain/reservations");
    const { type, rooms } = await makeRoomType(2);
    const r = await makePending(type.id, "2030-03-01", "2030-03-03");
    await transitionReservation(r.id, "confirmed", owner, null, { autoAssign: true });
    await transitionReservation(r.id, "checked_in", owner);
    const ids = rooms.map((x) => x.id);
    expect(Object.values(await roomStatuses(ids)).sort()).toEqual(["available", "occupied"]);
    await transitionReservation(r.id, "checked_out", owner, null, {
      now: new Date("2030-03-03T10:00:00Z"),
    });
    expect(Object.values(await roomStatuses(ids)).sort()).toEqual(["available", "cleaning"]);
    expect(await eventTypes(r.id)).not.toContain("early_check_out");
  });

  it("a room with an active stay cannot be set 'available' by hand", async () => {
    const { transitionReservation } = await import("@/lib/domain/reservations");
    const { setRoomStatus } = await import("@/lib/domain/inventory-admin");
    const { type, rooms } = await makeRoomType(1);
    const r = await makePending(type.id, "2030-03-10", "2030-03-12");
    await transitionReservation(r.id, "confirmed", owner, null, { autoAssign: true });
    await transitionReservation(r.id, "checked_in", owner);
    await expect(setRoomStatus(rooms[0]!.id, "available")).rejects.toMatchObject({
      code: "ROOM_CONFLICT",
    });
    await transitionReservation(r.id, "checked_out", owner, null, {
      now: new Date("2030-03-12T10:00:00Z"),
    });
    await expect(setRoomStatus(rooms[0]!.id, "available")).resolves.toMatchObject({
      status: "available",
    });
  });

  it("early check-out shrinks the stay, frees the nights and logs an event", async () => {
    const { transitionReservation } = await import("@/lib/domain/reservations");
    const { loadAvailability } = await import("@/lib/domain/inventory-availability");
    const { getDb } = await import("@/lib/db");
    const { type } = await makeRoomType(1);
    const r = await makePending(type.id, "2030-04-01", "2030-04-08");
    await transitionReservation(r.id, "confirmed", owner, null, { autoAssign: true });
    await transitionReservation(r.id, "checked_in", owner);
    const before = await loadAvailability(getDb(), type.id, "2030-04-04", "2030-04-08");
    expect(before.freeUnits).toBe(0);

    const out = await transitionReservation(r.id, "checked_out", owner, null, {
      now: new Date("2030-04-03T09:00:00Z"),
    });
    expect(out.checkOut).toBe("2030-04-03");
    const after = await loadAvailability(getDb(), type.id, "2030-04-03", "2030-04-08");
    expect(after.freeUnits).toBe(1);
    expect(await eventTypes(r.id)).toContain("early_check_out");
  });

  it("early check-out on the arrival day keeps a one-night minimum", async () => {
    const { transitionReservation } = await import("@/lib/domain/reservations");
    const { type } = await makeRoomType(1);
    const r = await makePending(type.id, "2030-04-10", "2030-04-15");
    await transitionReservation(r.id, "confirmed", owner, null, { autoAssign: true });
    await transitionReservation(r.id, "checked_in", owner);
    const out = await transitionReservation(r.id, "checked_out", owner, null, {
      now: new Date("2030-04-10T09:00:00Z"),
    });
    expect(out.checkOut).toBe("2030-04-11");
  });

  it("moveRoom (in-house) closes the old hold, opens the new one, updates statuses", async () => {
    const { transitionReservation, moveRoom } = await import("@/lib/domain/reservations");
    const { getDb } = await import("@/lib/db");
    const { reservationRooms } = await import("@/lib/db/schema");
    const { type, rooms } = await makeRoomType(2);
    const [a, b] = [rooms[0]!, rooms[1]!];
    const r = await makePending(type.id, "2030-05-01", "2030-05-06");
    await transitionReservation(r.id, "confirmed", owner, null, { roomIds: [a.id] });
    await transitionReservation(r.id, "checked_in", owner);
    await moveRoom(
      r.id,
      a.id,
      b.id,
      "2030-05-03",
      "climatisation en panne",
      owner,
      new Date("2030-05-03T12:00:00Z"),
    );

    const holds = await getDb()
      .select()
      .from(reservationRooms)
      .where(eq(reservationRooms.reservationId, r.id));
    const active = holds.filter((h) => h.active);
    expect(active).toHaveLength(1);
    expect(active[0]!.roomId).toBe(b.id);
    expect(active[0]!.stay).toBe("[2030-05-03,2030-05-06)");
    expect(holds.find((h) => h.roomId === a.id)?.stay).toBe("[2030-05-01,2030-05-03)");
    expect(await roomStatuses([a.id, b.id])).toEqual({ [a.id]: "cleaning", [b.id]: "occupied" });
    expect(await eventTypes(r.id)).toContain("room_moved");
  });

  it("moveRoom honors the exclusion constraint and the same-type rule", async () => {
    const { transitionReservation, moveRoom } = await import("@/lib/domain/reservations");
    const { type, rooms } = await makeRoomType(2);
    const other = await makeRoomType(1);
    const r1 = await makePending(type.id, "2030-06-01", "2030-06-05");
    const r2 = await makePending(type.id, "2030-06-02", "2030-06-04");
    await transitionReservation(r1.id, "confirmed", owner, null, { roomIds: [rooms[0]!.id] });
    await transitionReservation(r2.id, "confirmed", owner, null, { roomIds: [rooms[1]!.id] });
    // r2 holds rooms[1] during the move window → conflict
    await expect(
      moveRoom(r1.id, rooms[0]!.id, rooms[1]!.id, "2030-06-01", "test", owner),
    ).rejects.toMatchObject({ code: "ROOM_CONFLICT" });
    await expect(
      moveRoom(r1.id, rooms[0]!.id, other.rooms[0]!.id, "2030-06-01", "test", owner),
    ).rejects.toMatchObject({ code: "ROOM_CONFLICT" });
    // a confirmed reservation can only move from its arrival date
    await expect(
      moveRoom(r1.id, rooms[0]!.id, rooms[1]!.id, "2030-06-03", "test", owner),
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
    // nothing changed
    expect(await eventTypes(r1.id)).not.toContain("room_moved");
  });

  it("createReservationByStaff: phone booking confirmed, availability checked in the same transaction", async () => {
    const { createReservationByStaff } = await import("@/lib/domain/reservations");
    const { type } = await makeRoomType(1);
    const input = {
      source: "phone" as const,
      status: "confirmed" as const,
      fullName: "Appel Client",
      email: "a@test.local",
      phone: "0555123456",
      checkIn: "2030-07-01",
      checkOut: "2030-07-03",
      adults: 2,
      children: 0,
      roomTypeId: type.id,
      autoAssign: true,
    };
    const created = await createReservationByStaff(input, owner);
    expect(created).toMatchObject({ status: "confirmed", source: "phone", quotedTotalDzd: 20_000 });
    expect(await eventTypes(created.id)).toEqual(
      expect.arrayContaining(["created", "rooms_assigned"]),
    );
    await expect(createReservationByStaff(input, owner)).rejects.toMatchObject({
      code: "NO_AVAILABILITY",
    });
  });

  it("createReservationByStaff: concurrent last-room race has one winner", async () => {
    const { createReservationByStaff } = await import("@/lib/domain/reservations");
    const { type } = await makeRoomType(1);
    const mk = (n: number) =>
      createReservationByStaff(
        {
          source: "walk_in",
          status: "confirmed",
          fullName: `Guest ${n}`,
          email: "a@test.local",
          phone: "0555123456",
          checkIn: "2030-07-10",
          checkOut: "2030-07-12",
          adults: 1,
          children: 0,
          roomTypeId: type.id,
        },
        owner,
      );
    const results = await Promise.allSettled([mk(1), mk(2), mk(3)]);
    expect(results.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  });

  it("createReservationByStaff: walk-in is checked in, rooms occupied; rooms are mandatory", async () => {
    const { createReservationByStaff } = await import("@/lib/domain/reservations");
    const { type, rooms } = await makeRoomType(2);
    const base = {
      source: "walk_in" as const,
      status: "checked_in" as const,
      fullName: "Walk In",
      email: "w@test.local",
      phone: "0555123456",
      checkIn: "2030-08-01",
      checkOut: "2030-08-02",
      adults: 1,
      children: 0,
      roomTypeId: type.id,
    };
    await expect(createReservationByStaff(base, owner)).rejects.toMatchObject({
      code: "ROOMS_NOT_ASSIGNED",
    });
    const created = await createReservationByStaff({ ...base, roomIds: [rooms[1]!.id] }, owner);
    expect(created).toMatchObject({ status: "checked_in", source: "walk_in" });
    expect((await roomStatuses([rooms[1]!.id]))[rooms[1]!.id]).toBe("occupied");
  });

  it("setReservationRoomType: pending or confirmed-without-rooms, logged; refused otherwise", async () => {
    const { setReservationRoomType, transitionReservation, assignRooms } =
      await import("@/lib/domain/reservations");
    const { getDb } = await import("@/lib/db");
    const { reservations } = await import("@/lib/db/schema");
    const { type } = await makeRoomType(1);
    const full = await makeRoomType(1);
    const none = await makePending(null, "2030-09-01", "2030-09-03");
    await setReservationRoomType(none.id, type.id, owner);
    expect(await eventTypes(none.id)).toContain("room_type_changed");

    // confirmed but without a room type (legacy rows): force the state, then fix it.
    await transitionReservation(none.id, "confirmed", owner);
    await setReservationRoomType(none.id, full.type.id, owner);
    const [row] = await getDb().select().from(reservations).where(eq(reservations.id, none.id));
    expect(row?.roomTypeId).toBe(full.type.id);

    // with a room assigned, the type is frozen
    await assignRooms(none.id, [full.rooms[0]!.id], owner);
    await expect(setReservationRoomType(none.id, type.id, owner)).rejects.toMatchObject({
      code: "INVALID_TRANSITION",
    });
  });

  it("setReservationRoomType on a confirmed reservation re-checks availability", async () => {
    const { setReservationRoomType, transitionReservation } =
      await import("@/lib/domain/reservations");
    const { getDb } = await import("@/lib/db");
    const { reservations } = await import("@/lib/db/schema");
    const a = await makeRoomType(1);
    const b = await makeRoomType(1);
    const blocker = await makePending(b.type.id, "2030-10-01", "2030-10-03");
    await transitionReservation(blocker.id, "confirmed", owner, null, { autoAssign: true });
    const r = await makePending(a.type.id, "2030-10-01", "2030-10-03");
    await transitionReservation(r.id, "confirmed", owner);
    await expect(setReservationRoomType(r.id, b.type.id, owner)).rejects.toMatchObject({
      code: "NO_AVAILABILITY",
    });
    const [row] = await getDb()
      .select()
      .from(reservations)
      .where(and(eq(reservations.id, r.id)));
    expect(row?.roomTypeId).toBe(a.type.id);
  });
});
