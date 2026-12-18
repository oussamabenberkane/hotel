import { and, asc, desc, gte, ilike, inArray, lte, or, sql, type SQL } from "drizzle-orm";
import { addDays } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { dayPassRequests, type DayPassRequest, type DayPassStatus } from "@/lib/db/schema";
import { confirmedVisitors } from "@/lib/domain/day-passes";
import { isInSeason } from "@/lib/domain/park";
import { getSettings } from "@/lib/domain/settings";

export const DAY_PASS_PAGE_SIZE = 25;

export type DayPassFilters = {
  status?: DayPassStatus[];
  /** Visit date range, both ends included. */
  from?: string;
  to?: string;
  q?: string;
  page: number;
};

export type DayPassDay = {
  date: string;
  confirmed: number;
  capacity: number;
  remaining: number;
  inSeason: boolean;
};

export type DayPassList = {
  rows: DayPassRequest[];
  total: number;
  /** One entry per visit date shown, with the capacity already taken. */
  days: Record<string, DayPassDay>;
  capacity: number;
};

function like(value: string): string {
  return `%${value.replace(/[\\%_]/g, "\\$&")}%`;
}

export async function listDayPasses(f: DayPassFilters): Promise<DayPassList> {
  const db = getDb();
  const q = f.q?.trim();
  const where: SQL | undefined = and(
    f.status?.length ? inArray(dayPassRequests.status, f.status) : undefined,
    f.from ? gte(dayPassRequests.visitDate, f.from) : undefined,
    f.to ? lte(dayPassRequests.visitDate, f.to) : undefined,
    q
      ? or(
          ilike(dayPassRequests.reference, like(q)),
          ilike(dayPassRequests.fullName, like(q)),
          ilike(dayPassRequests.email, like(q)),
          ilike(dayPassRequests.phone, like(q)),
        )
      : undefined,
  );
  const [rows, [count], settings] = await Promise.all([
    db
      .select()
      .from(dayPassRequests)
      .where(where)
      // Pending first (they need an answer), then by visit date.
      .orderBy(
        sql`(${dayPassRequests.status} = 'pending') desc`,
        asc(dayPassRequests.visitDate),
        desc(dayPassRequests.createdAt),
      )
      .limit(DAY_PASS_PAGE_SIZE)
      .offset((Math.max(1, f.page) - 1) * DAY_PASS_PAGE_SIZE),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(dayPassRequests)
      .where(where),
    getSettings(db, ["park.daily_capacity", "park.season"]),
  ]);

  const capacity = settings["park.daily_capacity"];
  const dates = [...new Set(rows.map((r) => r.visitDate))];
  const days: Record<string, DayPassDay> = {};
  await Promise.all(
    dates.map(async (date) => {
      const confirmed = await confirmedVisitors(db, date);
      days[date] = {
        date,
        confirmed,
        capacity,
        remaining: Math.max(0, capacity - confirmed),
        inSeason: isInSeason(date, settings["park.season"]),
      };
    }),
  );
  return { rows, total: count?.n ?? 0, days, capacity };
}

/** Confirmed visitors against capacity for `days` consecutive dates starting at `from`. */
export async function getCapacityStrip(from: string, days: number): Promise<DayPassDay[]> {
  const db = getDb();
  const settings = await getSettings(db, ["park.daily_capacity", "park.season"]);
  const dates = Array.from({ length: days }, (_, i) => addDays(from, i));
  const counts = await Promise.all(dates.map((date) => confirmedVisitors(db, date)));
  return dates.map((date, i) => ({
    date,
    confirmed: counts[i] ?? 0,
    capacity: settings["park.daily_capacity"],
    remaining: Math.max(0, settings["park.daily_capacity"] - (counts[i] ?? 0)),
    inSeason: isInSeason(date, settings["park.season"]),
  }));
}
