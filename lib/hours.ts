import { site } from "@/content/site";

/**
 * Opening hours as the public site shows them. The values live in hotel_settings
 * (owner-editable under /admin/parametres); this file only formats them.
 */
export type HotelHours = {
  checkIn: string; // "14:00"
  checkOut: string; // "12:00"
  parkHours: { open: string; close: string }; // "10:00" – "18:00"
  parkSeason: { open: string; close: string }; // "06-01" – "09-30"
};

const MONTHS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

/** The settings keys the public hours come from. */
export function hoursFromSettings(s: {
  "park.season": { open: string; close: string };
  "park.hours": { open: string; close: string };
  "hotel.check_in_time": string;
  "hotel.check_out_time": string;
}): HotelHours {
  return {
    checkIn: s["hotel.check_in_time"],
    checkOut: s["hotel.check_out_time"],
    parkHours: s["park.hours"],
    parkSeason: s["park.season"],
  };
}

/** "14:00" -> "14 h", "14:30" -> "14 h 30", "09:05" -> "9 h 05". */
export function formatHour(time: string): string {
  const [h = "", m = ""] = time.split(":");
  const hour = String(Number(h));
  return m === "00" ? `${hour} h` : `${hour} h ${m}`;
}

/** "06-01" -> "1er juin", "09-30" -> "30 septembre". */
export function formatSeasonDate(monthDay: string): string {
  const [m = "", d = ""] = monthDay.split("-");
  const day = Number(d);
  return `${day === 1 ? "1er" : day} ${MONTHS[Number(m) - 1] ?? ""}`.trim();
}

/** "du 1er juin au 30 septembre". */
export function formatSeason(season: { open: string; close: string }): string {
  return `du ${formatSeasonDate(season.open)} au ${formatSeasonDate(season.close)}`;
}

/** "10 h – 18 h". */
export function formatParkHours(hours: { open: string; close: string }): string {
  return `${formatHour(hours.open)} – ${formatHour(hours.close)}`;
}

/** The "Horaires" list of the contact section. Reception is not a setting: it stays in content/site.ts. */
export function hoursRows(hours: HotelHours): { label: string; value: string }[] {
  return [
    { label: "Réception", value: site.receptionHours },
    { label: "Arrivée (check-in)", value: `à partir de ${formatHour(hours.checkIn)}` },
    { label: "Départ (check-out)", value: `avant ${formatHour(hours.checkOut)}` },
    {
      label: "Parc aquatique",
      value: `${formatParkHours(hours.parkHours)}, ${formatSeason(hours.parkSeason)}`,
    },
  ];
}
