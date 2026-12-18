import { isValidISO } from "@/lib/dates";
import {
  dayPassStatus,
  reservationSource,
  reservationStatus,
  type DayPassStatus,
  type ReservationSource,
  type ReservationStatus,
} from "@/lib/db/schema";
import type { DayPassFilters } from "@/lib/queries/admin/day-passes";
import type { ReservationFilters, ReservationSort } from "@/lib/queries/admin/reservations";

export type RawParams = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined): string | undefined =>
  (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
const date = (v: string | string[] | undefined) => {
  const s = one(v);
  return s && isValidISO(s) ? s : undefined;
};
const page = (v: string | string[] | undefined) => {
  const n = Number(one(v));
  return Number.isInteger(n) && n >= 1 && n <= 10_000 ? n : 1;
};

/** Status tabs of the inbox. "closed" groups every way a request can end without a stay. */
export const RESERVATION_TABS = [
  { value: "", label: "Toutes", statuses: undefined },
  { value: "pending", label: "En attente", statuses: ["pending"] },
  { value: "confirmed", label: "Confirmées", statuses: ["confirmed"] },
  { value: "checked_in", label: "En séjour", statuses: ["checked_in"] },
  { value: "checked_out", label: "Terminées", statuses: ["checked_out"] },
  {
    value: "closed",
    label: "Refusées et annulées",
    statuses: ["declined", "cancelled", "no_show"],
  },
] as const satisfies readonly {
  value: string;
  label: string;
  statuses: ReservationStatus[] | undefined;
}[];

const SORTS: ReservationSort[] = ["created", "arrival", "name", "status"];
const isUnion = <T extends string>(values: readonly T[], v: string | undefined): v is T =>
  v !== undefined && (values as readonly string[]).includes(v);

export function parseReservationParams(raw: RawParams): {
  filters: ReservationFilters;
  tab: string;
} {
  const tabValue = one(raw.statut) ?? "";
  const tab = RESERVATION_TABS.find((t) => t.value === tabValue) ?? RESERVATION_TABS[0];
  const source = one(raw.source);
  const sort = one(raw.tri);
  const roomTypeId = one(raw.type);
  return {
    tab: tab.value,
    filters: {
      status: tab.statuses ? [...tab.statuses] : undefined,
      from: date(raw.du),
      to: date(raw.au),
      source: isUnion<ReservationSource>(reservationSource.enumValues, source) ? source : undefined,
      roomTypeId: roomTypeId && /^[0-9a-f-]{36}$/i.test(roomTypeId) ? roomTypeId : undefined,
      q: one(raw.q)?.slice(0, 80),
      sort: isUnion(SORTS, sort) ? sort : "created",
      dir: one(raw.ordre) === "asc" ? "asc" : "desc",
      page: page(raw.page),
    },
  };
}

export const DAY_PASS_TABS = [
  { value: "", label: "Toutes", statuses: undefined },
  { value: "pending", label: "En attente", statuses: ["pending"] },
  { value: "confirmed", label: "Confirmés", statuses: ["confirmed"] },
  { value: "used", label: "Utilisés", statuses: ["used"] },
  { value: "closed", label: "Refusés et annulés", statuses: ["declined", "cancelled"] },
] as const satisfies readonly {
  value: string;
  label: string;
  statuses: DayPassStatus[] | undefined;
}[];

export function parseDayPassParams(raw: RawParams): { filters: DayPassFilters; tab: string } {
  const tabValue = one(raw.statut) ?? "";
  const tab = DAY_PASS_TABS.find((t) => t.value === tabValue) ?? DAY_PASS_TABS[0];
  const day = date(raw.jour);
  return {
    tab: tab.value,
    filters: {
      status: tab.statuses ? [...tab.statuses] : undefined,
      from: day ?? date(raw.du),
      to: day ?? date(raw.au),
      q: one(raw.q)?.slice(0, 80),
      page: page(raw.page),
    },
  };
}

/** Rebuilds a query string with some parameters replaced (empty values are dropped). */
export function withParams(raw: RawParams, patch: Record<string, string | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...raw, ...patch })) {
    const v = Array.isArray(value) ? value[0] : value;
    if (v) params.set(key, v);
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}
