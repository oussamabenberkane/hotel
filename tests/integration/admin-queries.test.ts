import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { hasTestDatabase, makeActor, makePending, makeRoomType, resetDatabase } from "./helpers";
import type { Actor } from "@/lib/domain/actor";

process.env.BETTER_AUTH_SECRET ??= "integration-test-secret-integration-test-secret";
process.env.BETTER_AUTH_URL ??= "http://localhost:3000";

describe("admin domain + queries (database)", { skip: !hasTestDatabase }, () => {
  let owner: Actor;

  beforeAll(async () => {
    await resetDatabase();
    owner = await makeActor("owner");
  });
  afterAll(async () => {
    const { closeDb } = await import("@/lib/db");
    await closeDb();
  });

  it("staff reservation without e-mail is stored with an empty e-mail and notify skips it", async () => {
    const { createReservationByStaff } = await import("@/lib/domain/reservations");
    const { buildMessages } = await import("@/lib/email/templates");
    const { type } = await makeRoomType(1);
    const r = await createReservationByStaff(
      {
        fullName: "Sans Email",
        phone: "0555123456",
        checkIn: "2031-03-01",
        checkOut: "2031-03-03",
        adults: 2,
        children: 0,
        roomTypeId: type.id,
        source: "phone",
        status: "confirmed",
        autoAssign: true,
      },
      owner,
    );
    expect(r.email).toBe("");
    expect(r.status).toBe("confirmed");
    // No guest message is built for an empty e-mail (and notify() would drop it anyway).
    const messages = buildMessages(
      { type: "reservation.confirmed", reservation: r },
      { hotelEmail: "h@x.dz", baseUrl: "http://x" },
    );
    expect(messages).toEqual([]);
  });

  it("notify() sends nothing and does not throw for a guest without e-mail", async () => {
    const send = vi.fn();
    vi.doMock("@/lib/email/send", () => ({ sendEmail: send }));
    vi.resetModules();
    process.env.RESEND_API_KEY = "re_test";
    process.env.MAIL_FROM = "Test <t@example.dev>";
    const { notify } = await import("@/lib/notify");
    const { getDb } = await import("@/lib/db");
    const { reservations } = await import("@/lib/db/schema");
    const [row] = await getDb()
      .select()
      .from(reservations)
      .where(eq(reservations.fullName, "Sans Email"));
    await expect(
      notify({ type: "reservation.confirmed", reservation: row! }),
    ).resolves.toBeUndefined();
    expect(send).not.toHaveBeenCalled();
    delete process.env.RESEND_API_KEY;
    delete process.env.MAIL_FROM;
    vi.doUnmock("@/lib/email/send");
  });

  it("editing the settings changes what the public hours, FAQ and contact list show", async () => {
    const { updateSetting, getSettings } = await import("@/lib/domain/settings");
    const { getDb } = await import("@/lib/db");
    const { hoursFromSettings, hoursRows } = await import("@/lib/hours");
    const { buildFaq } = await import("@/content/faq");
    const keys = [
      "park.season",
      "park.hours",
      "hotel.check_in_time",
      "hotel.check_out_time",
    ] as const;
    await updateSetting("hotel.check_in_time", "16:00", owner);
    await updateSetting("hotel.check_out_time", "10:30", owner);
    await updateSetting("park.hours", { open: "08:00", close: "20:00" }, owner);
    await updateSetting("park.season", { open: "05-01", close: "10-15" }, owner);
    const hours = hoursFromSettings(await getSettings(getDb(), keys));
    expect(hours.checkIn).toBe("16:00");
    expect(buildFaq(hours)[0]!.answer).toContain("à partir de 16 h et le départ avant 10 h 30");
    expect(hoursRows(hours).find((r) => r.label === "Parc aquatique")!.value).toBe(
      "8 h – 20 h, du 1er mai au 15 octobre",
    );
  });

  it("a staff e-mail of only spaces is stored as '' and never matches a search", async () => {
    const { createReservationByStaff } = await import("@/lib/domain/reservations");
    const { listReservations } = await import("@/lib/queries/admin/reservations");
    const { type } = await makeRoomType(1);
    const r = await createReservationByStaff(
      {
        fullName: "Espaces Seulement",
        email: "   ",
        phone: "0555123457",
        checkIn: "2031-05-01",
        checkOut: "2031-05-02",
        adults: 1,
        children: 0,
        roomTypeId: type.id,
        source: "walk_in",
        status: "confirmed",
        autoAssign: true,
      },
      owner,
    );
    expect(r.email).toBe("");
    const byAt = await listReservations({ q: "@", sort: "created", dir: "desc", page: 1 });
    expect(byAt.rows.map((row) => row.id)).not.toContain(r.id);
    const byName = await listReservations({
      q: "Espaces Seulement",
      sort: "created",
      dir: "desc",
      page: 1,
    });
    expect(byName.rows.map((row) => row.id)).toContain(r.id);
    expect(byName.rows[0]!.email).toBe("");
  });

  it("staff can create a pending reservation without a room type; it holds no room", async () => {
    const { createReservationByStaff } = await import("@/lib/domain/reservations");
    const r = await createReservationByStaff(
      {
        fullName: "Plus Tard",
        phone: "0555123456",
        checkIn: "2031-04-01",
        checkOut: "2031-04-02",
        adults: 1,
        children: 0,
        source: "phone",
        status: "pending",
      },
      owner,
    );
    expect(r.status).toBe("pending");
    expect(r.roomTypeId).toBeNull();
    expect(r.quotedTotalDzd).toBeNull();
  });

  it("a confirmed staff reservation needs a room type", async () => {
    const { createReservationByStaff } = await import("@/lib/domain/reservations");
    await expect(
      createReservationByStaff(
        {
          fullName: "X Y",
          phone: "0555123456",
          checkIn: "2031-04-01",
          checkOut: "2031-04-02",
          adults: 1,
          children: 0,
          source: "phone",
          status: "confirmed",
        },
        owner,
      ),
    ).rejects.toMatchObject({ code: "MISSING_ROOM_TYPE" });
  });

  it("updateSetting writes an audit row with old and new value, and nothing when unchanged", async () => {
    const { updateSetting } = await import("@/lib/domain/settings");
    const { getDb } = await import("@/lib/db");
    const { settingsAudit } = await import("@/lib/db/schema");
    await updateSetting("park.daily_capacity", 450, owner);
    await updateSetting("park.daily_capacity", 450, owner);
    await expect(updateSetting("park.daily_capacity", 0, owner)).rejects.toThrow();
    const rows = await getDb()
      .select()
      .from(settingsAudit)
      .where(eq(settingsAudit.key, "park.daily_capacity"));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ oldValue: 600, newValue: 450, actorUserId: owner.id });
  });

  it("a room type price change is audited", async () => {
    const { updateRoomType } = await import("@/lib/domain/inventory-admin");
    const { getDb } = await import("@/lib/db");
    const { settingsAudit } = await import("@/lib/db/schema");
    const { type } = await makeRoomType(1);
    await updateRoomType(type.id, { basePriceDzd: 12345 }, owner);
    await updateRoomType(type.id, { name: "Renommée" }, owner);
    const rows = await getDb()
      .select()
      .from(settingsAudit)
      .where(eq(settingsAudit.key, `room_type.price:${type.slug}`));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ oldValue: 10000, newValue: 12345 });
  });

  it("listReservations filters, searches (name, phone digits, reference), sorts and paginates", async () => {
    const { listReservations, RESERVATIONS_PAGE_SIZE } =
      await import("@/lib/queries/admin/reservations");
    const { type } = await makeRoomType(1);
    const a = await makePending(type.id, "2032-01-10", "2032-01-12");
    await makePending(null, "2032-02-10", "2032-02-12");
    const f = { sort: "arrival" as const, dir: "asc" as const, page: 1 };

    const range = await listReservations({ ...f, from: "2032-01-01", to: "2032-01-31" });
    expect(range.rows.map((r) => r.reference)).toEqual([a.reference]);
    expect(range.rows[0]?.roomTypeName).toBe(type.name);

    expect((await listReservations({ ...f, q: a.reference.toLowerCase() })).total).toBe(1);
    expect((await listReservations({ ...f, q: "0555 12 34 56" })).total).toBeGreaterThan(0);
    expect((await listReservations({ ...f, q: "100%" })).total).toBe(0); // % is literal
    expect(
      (await listReservations({ ...f, roomTypeId: type.id })).rows.every(
        (r) => r.roomTypeName === type.name,
      ),
    ).toBe(true);
    expect(
      (await listReservations({ ...f, status: ["confirmed"], from: "2032-01-01" })).total,
    ).toBe(0);

    const asc = await listReservations({ ...f, from: "2032-01-01" });
    const desc = await listReservations({ ...f, dir: "desc", from: "2032-01-01" });
    expect(asc.rows[0]!.checkIn <= asc.rows[1]!.checkIn).toBe(true);
    expect(desc.rows[0]!.checkIn >= desc.rows[1]!.checkIn).toBe(true);
    expect(RESERVATIONS_PAGE_SIZE).toBeGreaterThan(1);
    expect((await listReservations({ ...f, page: 99 })).rows).toEqual([]);
  });

  it("getReservationDetail returns availability by type, history and allowed transitions", async () => {
    const { getReservationDetail } = await import("@/lib/queries/admin/reservations");
    const { transitionReservation } = await import("@/lib/domain/reservations");
    const { type, rooms } = await makeRoomType(2);
    const r = await makePending(type.id, "2033-05-01", "2033-05-04");
    let d = await getReservationDetail(r.id);
    expect(d?.allowedTransitions).toEqual(["confirmed", "declined", "cancelled"]);
    expect(d?.availability[type.id]?.freeUnits).toBe(2);
    expect(d?.events.map((e) => e.type)).toEqual(["created"]);

    await transitionReservation(r.id, "confirmed", owner, null, { roomIds: [rooms[0]!.id] });
    d = await getReservationDetail(r.id);
    expect(d?.rooms.map((x) => x.roomId)).toEqual([rooms[0]!.id]);
    expect(d?.move?.candidates.map((c) => c.id)).toEqual([rooms[1]!.id]); // same type, free, not itself
    expect(d?.events[0]?.actorName).toBeTruthy();
    expect(await getReservationDetail("00000000-0000-4000-8000-000000000000")).toBeNull();
  });

  it("room board shows the checked-in guest on an occupied room only", async () => {
    const { getRoomBoard } = await import("@/lib/queries/admin/rooms");
    const { transitionReservation } = await import("@/lib/domain/reservations");
    const { setRoomStatus } = await import("@/lib/domain/inventory-admin");
    const { type, rooms } = await makeRoomType(2);
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Algiers" }).format(
      new Date(),
    );
    const tomorrow = new Date(Date.now() + 86_400_000 * 2).toISOString().slice(0, 10);
    const r = await makePending(type.id, today, tomorrow);
    await transitionReservation(r.id, "confirmed", owner, null, { roomIds: [rooms[0]!.id] });
    await transitionReservation(r.id, "checked_in", owner);
    const board = await getRoomBoard(today);
    const all = board.floors.flatMap((f) => f.rooms);
    const occupied = all.find((x) => x.id === rooms[0]!.id);
    expect(occupied?.status).toBe("occupied");
    expect(occupied?.guest?.fullName).toBe("Test Guest");
    expect(all.find((x) => x.id === rooms[1]!.id)?.guest).toBeNull();
    // Domain rule behind the disabled option: cannot be freed by hand.
    await expect(setRoomStatus(rooms[0]!.id, "available")).rejects.toMatchObject({
      code: "ROOM_CONFLICT",
    });
    await setRoomStatus(rooms[1]!.id, "maintenance");
  });

  it("dashboard counts arrivals, pending requests and rooms by status", async () => {
    const { getDashboard } = await import("@/lib/queries/admin/dashboard");
    const d = await getDashboard("2033-05-01");
    expect(d.pendingReservations).toBeGreaterThan(0);
    expect(d.arrivals.map((a) => a.fullName)).toContain("Test Guest");
    expect(d.activeRooms).toBeGreaterThan(0);
    expect(Object.values(d.roomsByStatus).reduce((a, b) => a + b, 0)).toBe(d.activeRooms);
    expect(d.park.capacity).toBe(450);
  });

  it("day-pass list reports confirmed visitors and remaining capacity per day", async () => {
    const { createDayPassRequest, transitionDayPass } = await import("@/lib/domain/day-passes");
    const { listDayPasses, getCapacityStrip } = await import("@/lib/queries/admin/day-passes");
    const p = await createDayPassRequest(
      {
        fullName: "Pass Test",
        email: "p@test.local",
        phone: "0555123456",
        visitDate: "2033-07-15",
        adults: 3,
        children: 1,
        message: undefined,
      },
      null,
    );
    await transitionDayPass(p.id, "confirmed", owner);
    const list = await listDayPasses({ page: 1, from: "2033-07-15", to: "2033-07-15" });
    expect(list.total).toBe(1);
    expect(list.days["2033-07-15"]).toMatchObject({
      confirmed: 4,
      capacity: 450,
      remaining: 446,
      inSeason: true,
    });
    const strip = await getCapacityStrip("2033-07-14", 3);
    expect(strip.map((d) => d.confirmed)).toEqual([0, 4, 0]);
    expect(
      (await listDayPasses({ page: 1, status: ["pending"] })).rows.every(
        (r) => r.status === "pending",
      ),
    ).toBe(true);
  });

  it("creates a receptionist, resets the password and ends sessions; owners cannot be reset", async () => {
    const { createReceptionist, resetStaffPassword, generateTemporaryPassword, setUserActive } =
      await import("@/lib/domain/users");
    const { getDb } = await import("@/lib/db");
    const { user, account } = await import("@/lib/db/schema");
    const pw = generateTemporaryPassword();
    expect(pw).toHaveLength(16);
    expect(generateTemporaryPassword()).not.toBe(pw);
    const created = await createReceptionist(
      { name: "Recep Test", email: "recep@test.local", password: pw },
      owner,
    );
    const before = (await getDb().select().from(account).where(eq(account.userId, created.id)))[0]
      ?.password;
    const next = await resetStaffPassword(created.id, owner);
    const after = (await getDb().select().from(account).where(eq(account.userId, created.id)))[0]
      ?.password;
    expect(next).toHaveLength(16);
    expect(after).not.toBe(before);
    await expect(resetStaffPassword(owner.id, owner)).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
    await expect(
      resetStaffPassword(created.id, { id: created.id, role: "receptionist" }),
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
    await expect(setUserActive(owner.id, false, owner)).rejects.toMatchObject({
      code: "INVALID_INPUT",
    }); // last owner
    await setUserActive(created.id, false, owner);
    expect((await getDb().select().from(user).where(eq(user.id, created.id)))[0]?.isActive).toBe(
      false,
    );
  });
});
