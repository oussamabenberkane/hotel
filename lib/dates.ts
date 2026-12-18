/**
 * Calendar-date helpers on plain `YYYY-MM-DD` strings.
 * All arithmetic goes through Date.UTC so no local time zone can shift a day.
 */
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseISO(iso: string): { y: number; m: number; d: number } {
  const match = ISO.exec(iso);
  if (!match) throw new Error(`Invalid ISO date: ${iso}`);
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

export function toISO(y: number, m: number, d: number): string {
  return new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
}

/** True for a well-formed, real calendar date (rejects 2026-02-31). */
export function isValidISO(value: string): boolean {
  if (!ISO.test(value)) return false;
  const { y, m, d } = parseISO(value);
  return toISO(y, m, d) === value;
}

export function addDays(iso: string, days: number): string {
  const { y, m, d } = parseISO(iso);
  return toISO(y, m, d + days);
}

/** First day of the month containing `iso`, shifted by `months`. */
export function addMonths(iso: string, months: number): string {
  const { y, m } = parseISO(iso);
  return toISO(y, m + months, 1);
}

export function startOfMonth(iso: string): string {
  const { y, m } = parseISO(iso);
  return toISO(y, m, 1);
}

export function endOfMonth(iso: string): string {
  const { y, m } = parseISO(iso);
  return toISO(y, m + 1, 0);
}

export function daysInMonth(iso: string): number {
  return parseISO(endOfMonth(iso)).d;
}

/** Monday = 0 … Sunday = 6. */
export function weekdayIndex(iso: string): number {
  const { y, m, d } = parseISO(iso);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

function format(iso: string, options: Intl.DateTimeFormatOptions): string {
  const { y, m, d } = parseISO(iso);
  return new Intl.DateTimeFormat("fr-FR", { ...options, timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

/** "lundi 14 juillet 2026" */
export const formatLong = (iso: string) =>
  format(iso, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

/** "14 juillet 2026" */
export const formatDay = (iso: string) =>
  format(iso, { day: "numeric", month: "long", year: "numeric" });

/** "14 juillet" */
export const formatDayMonth = (iso: string) => format(iso, { day: "numeric", month: "long" });

/** "14 juil." */
export const formatShort = (iso: string) => format(iso, { day: "numeric", month: "short" });

/** "lundi" */
export const formatWeekday = (iso: string) => format(iso, { weekday: "long" });

/** "juillet 2026" */
export const formatMonth = (iso: string) => format(iso, { month: "long", year: "numeric" });

/** Whole nights between two ISO dates (`to` − `from`). */
export function nightsBetween(from: string, to: string): number {
  const ms = Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

/** Today's date (YYYY-MM-DD) in the hotel's time zone (Africa/Algiers). */
export function todayInAlgiers(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Algiers",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
