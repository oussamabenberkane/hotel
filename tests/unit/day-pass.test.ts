import { describe, expect, it } from "vitest";
import { addDays, todayInAlgiers } from "@/lib/dates";
import { fitsDailyCapacity, isInSeason } from "@/lib/domain/park";
import { estimateDayPassTotal, isFamilyParty, quoteStay } from "@/lib/domain/pricing";
import { formatReference } from "@/lib/domain/references";
import { settingSchemas } from "@/lib/domain/settings";
import { dayPassSchema } from "@/lib/validation/day-pass";

const prices = { adult: 1500, child: 1000, family: 4500 };

describe("day-pass pricing", () => {
  it("applies the family tier to exactly 2 adults + 2 children", () => {
    expect(isFamilyParty(2, 2)).toBe(true);
    expect(estimateDayPassTotal(prices, 2, 2)).toBe(4500);
  });
  it("prices every other party per person", () => {
    expect(estimateDayPassTotal(prices, 1, 0)).toBe(1500);
    expect(estimateDayPassTotal(prices, 2, 1)).toBe(4000);
    expect(estimateDayPassTotal(prices, 2, 3)).toBe(6000);
    expect(estimateDayPassTotal(prices, 3, 2)).toBe(6500);
    expect(estimateDayPassTotal(prices, 1, 2)).toBe(3500);
  });
  it("stays in integers", () => {
    expect(Number.isInteger(estimateDayPassTotal(prices, 7, 5))).toBe(true);
  });
});

describe("daily capacity", () => {
  it("accepts a party that fits exactly", () => {
    expect(fitsDailyCapacity(596, 4, 600)).toBe(true);
  });
  it("rejects a party that exceeds by one", () => {
    expect(fitsDailyCapacity(597, 4, 600)).toBe(false);
  });
  it("accepts the first party of an empty day", () => {
    expect(fitsDailyCapacity(0, 600, 600)).toBe(true);
    expect(fitsDailyCapacity(0, 601, 600)).toBe(false);
  });
});

describe("park season", () => {
  const summer = { open: "06-01", close: "09-30" };
  it("includes both ends", () => {
    expect(isInSeason("2026-06-01", summer)).toBe(true);
    expect(isInSeason("2026-09-30", summer)).toBe(true);
  });
  it("excludes dates outside", () => {
    expect(isInSeason("2026-05-31", summer)).toBe(false);
    expect(isInSeason("2026-10-01", summer)).toBe(false);
  });
  it("supports a season that wraps over New Year", () => {
    const winter = { open: "11-01", close: "03-31" };
    expect(isInSeason("2026-12-25", winter)).toBe(true);
    expect(isInSeason("2027-02-01", winter)).toBe(true);
    expect(isInSeason("2026-07-01", winter)).toBe(false);
  });
});

describe("stay quote and references", () => {
  it("quotes nightly × nights × rooms in integer DZD", () => {
    expect(quoteStay(12000, 3, 2)).toBe(72000);
  });
  it("formats references AQH-YYYY-NNNN", () => {
    expect(formatReference("AQH", 2026, 7)).toBe("AQH-2026-0007");
    expect(formatReference("AQP", 2026, 12345)).toBe("AQP-2026-12345");
  });
});

describe("setting schemas", () => {
  it("accepts valid values and rejects invalid ones", () => {
    expect(settingSchemas["park.daily_capacity"].safeParse(600).success).toBe(true);
    expect(settingSchemas["park.daily_capacity"].safeParse(0).success).toBe(false);
    expect(settingSchemas["park.daily_capacity"].safeParse(10.5).success).toBe(false);
    expect(settingSchemas["park.season"].safeParse({ open: "06-01", close: "13-01" }).success).toBe(
      false,
    );
    expect(settingSchemas["park.hours"].safeParse({ open: "10:00", close: "18:00" }).success).toBe(
      true,
    );
    expect(settingSchemas["hotel.check_in_time"].safeParse("25:00").success).toBe(false);
    expect(
      settingSchemas["daypass.prices"].safeParse({ adult: 1500.5, child: 1000, family: 4500 })
        .success,
    ).toBe(false);
  });
});

describe("day pass input", () => {
  const base = {
    fullName: "Amel B.",
    email: "amel@exemple.com",
    phone: "0555 12 34 56",
    adults: 2,
    children: 2,
  };
  it("rejects a past visit date and an impossible date", () => {
    expect(dayPassSchema.safeParse({ ...base, visitDate: "2020-01-01" }).success).toBe(false);
    expect(dayPassSchema.safeParse({ ...base, visitDate: "2099-02-31" }).success).toBe(false);
  });
  it("accepts a valid party within the booking horizon", () => {
    const visitDate = addDays(todayInAlgiers(), 30);
    expect(dayPassSchema.safeParse({ ...base, visitDate }).success).toBe(true);
  });
  it("rejects a date beyond 18 months", () => {
    expect(
      dayPassSchema.safeParse({ ...base, visitDate: addDays(todayInAlgiers(), 700) }).success,
    ).toBe(false);
  });
  it("rejects parties that are empty of adults or oversized", () => {
    const visitDate = addDays(todayInAlgiers(), 30);
    expect(dayPassSchema.safeParse({ ...base, visitDate, adults: 0 }).success).toBe(false);
    expect(dayPassSchema.safeParse({ ...base, visitDate, adults: 30, children: 5 }).success).toBe(
      false,
    );
  });
});
