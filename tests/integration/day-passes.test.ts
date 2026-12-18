import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasTestDatabase, makeActor, resetDatabase } from "./helpers";
import type { Actor } from "@/lib/domain/actor";
import { addDays, todayInAlgiers } from "@/lib/dates";

const visitDate = addDays(todayInAlgiers(), 20);

describe("day passes (database)", { skip: !hasTestDatabase }, () => {
  let owner: Actor;

  beforeAll(async () => {
    const db = await resetDatabase();
    owner = await makeActor("owner");
    const { setSetting } = await import("@/lib/domain/settings");
    await setSetting(db, "park.daily_capacity", 10);
    // Open all year so the test does not depend on today's date.
    await setSetting(db, "park.season", { open: "01-01", close: "12-31" });
  });

  afterAll(async () => {
    const { closeDb } = await import("@/lib/db");
    await closeDb();
  });

  async function request(adults: number, children: number, date = visitDate) {
    const { createDayPassRequest } = await import("@/lib/domain/day-passes");
    return createDayPassRequest(
      {
        fullName: "Test Visitor",
        email: "v@test.local",
        phone: "0555123456",
        visitDate: date,
        adults,
        children,
        message: undefined,
      },
      null,
    );
  }

  it("creates AQP references and an estimate with the family tier", async () => {
    const family = await request(2, 2);
    expect(family.reference).toMatch(/^AQP-\d{4}-\d{4}$/);
    expect(family.estimatedTotalDzd).toBe(4500);
    expect((await request(3, 2)).estimatedTotalDzd).toBe(3 * 1500 + 2 * 1000);
  });

  it("refuses requests outside the park season", async () => {
    const { getDb } = await import("@/lib/db");
    const { setSetting } = await import("@/lib/domain/settings");
    await setSetting(getDb(), "park.season", { open: "06-01", close: "06-02" });
    await expect(request(1, 0, "2031-12-15")).rejects.toMatchObject({ code: "OUT_OF_SEASON" });
    await setSetting(getDb(), "park.season", { open: "01-01", close: "12-31" });
  });

  it("concurrent confirmations cannot exceed the daily capacity", async () => {
    const { transitionDayPass } = await import("@/lib/domain/day-passes");
    const date = addDays(todayInAlgiers(), 40);
    const a = await request(4, 2, date); // 6 people
    const b = await request(4, 2, date); // 6 people: 12 > 10
    const results = await Promise.allSettled([
      transitionDayPass(a.id, "confirmed", owner),
      transitionDayPass(b.id, "confirmed", owner),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(
      (results.find((r) => r.status === "rejected") as PromiseRejectedResult).reason,
    ).toMatchObject({
      code: "CAPACITY_EXCEEDED",
    });
  });

  it("accepts a party that fills the day exactly, then rejects one more", async () => {
    const { transitionDayPass } = await import("@/lib/domain/day-passes");
    const date = addDays(todayInAlgiers(), 50);
    const exact = await request(6, 4, date); // 10 = capacity
    const extra = await request(1, 0, date);
    await expect(transitionDayPass(exact.id, "confirmed", owner)).resolves.toMatchObject({
      status: "confirmed",
    });
    await expect(transitionDayPass(extra.id, "confirmed", owner)).rejects.toMatchObject({
      code: "CAPACITY_EXCEEDED",
    });
  });

  it("cancelling a confirmed request frees its capacity", async () => {
    const { transitionDayPass } = await import("@/lib/domain/day-passes");
    const date = addDays(todayInAlgiers(), 60);
    const first = await request(6, 4, date);
    const second = await request(2, 0, date);
    await transitionDayPass(first.id, "confirmed", owner);
    await expect(transitionDayPass(second.id, "confirmed", owner)).rejects.toMatchObject({
      code: "CAPACITY_EXCEEDED",
    });
    await transitionDayPass(first.id, "cancelled", owner);
    await expect(transitionDayPass(second.id, "confirmed", owner)).resolves.toMatchObject({
      status: "confirmed",
    });
  });

  it("rejects illegal day-pass transitions", async () => {
    const { transitionDayPass } = await import("@/lib/domain/day-passes");
    const r = await request(1, 0);
    await expect(transitionDayPass(r.id, "used", owner)).rejects.toMatchObject({
      code: "INVALID_TRANSITION",
    });
  });
});
