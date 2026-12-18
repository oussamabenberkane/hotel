import { describe, expect, it } from "vitest";
import { buildFaq } from "@/content/faq";
import { hotelJsonLd } from "@/lib/seo";
import {
  formatHour,
  formatSeason,
  formatSeasonDate,
  hoursFromSettings,
  hoursRows,
  type HotelHours,
} from "@/lib/hours";
import { settingDefaults } from "@/lib/domain/settings";

const hours: HotelHours = {
  checkIn: "15:30",
  checkOut: "11:00",
  parkHours: { open: "09:00", close: "19:30" },
  parkSeason: { open: "05-15", close: "10-01" },
};

describe("public hours formatting", () => {
  it("formats hours and season dates in French", () => {
    expect(formatHour("14:00")).toBe("14 h");
    expect(formatHour("09:05")).toBe("9 h 05");
    expect(formatHour("15:30")).toBe("15 h 30");
    expect(formatSeasonDate("06-01")).toBe("1er juin");
    expect(formatSeasonDate("09-30")).toBe("30 septembre");
    expect(formatSeason({ open: "12-01", close: "02-28" })).toBe("du 1er décembre au 28 février");
  });

  it("the Horaires list follows the settings", () => {
    const rows = Object.fromEntries(hoursRows(hours).map((r) => [r.label, r.value]));
    expect(rows["Arrivée (check-in)"]).toBe("à partir de 15 h 30");
    expect(rows["Départ (check-out)"]).toBe("avant 11 h");
    expect(rows["Parc aquatique"]).toBe("9 h – 19 h 30, du 15 mai au 1er octobre");
    expect(rows["Réception"]).toBeTruthy();
  });

  it("the FAQ and the JSON-LD follow the settings", () => {
    const [checkin, , park] = buildFaq(hours);
    expect(checkin!.answer).toContain("à partir de 15 h 30 et le départ avant 11 h");
    expect(park!.answer).toContain("du 15 mai au 1er octobre, de 9 h à 19 h 30");
    const ld = hotelJsonLd(4, hours);
    expect(ld.checkinTime).toBe("15:30");
    expect(ld.checkoutTime).toBe("11:00");
  });

  it("the built-in defaults still produce sensible texts when the database is down", () => {
    const fallback = hoursFromSettings(settingDefaults);
    expect(fallback).toEqual({
      checkIn: "14:00",
      checkOut: "12:00",
      parkHours: { open: "10:00", close: "18:00" },
      parkSeason: { open: "06-01", close: "09-30" },
    });
    expect(buildFaq(fallback)[0]!.answer).toContain("à partir de 14 h et le départ avant 12 h");
  });
});
