import { and, asc, desc, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm";
import { addMonths, endOfMonth, startOfMonth, todayInAlgiers } from "@/lib/dates";
import { getDb } from "@/lib/db";
import {
  dayPassRequests,
  expenses,
  payments,
  reservations,
  type ExpenseCategory,
  type PaymentMethod,
} from "@/lib/db/schema";

/** All figures are integer DZD. "Cash basis": money counts on the day it was received or spent. */

const BILLABLE_RESERVATION = ["confirmed", "checked_in", "checked_out"] as const;
const BILLABLE_DAY_PASS = ["confirmed", "used"] as const;

export function currentMonth(): string {
  return todayInAlgiers().slice(0, 7);
}
export function isMonth(value: string | undefined): value is string {
  return Boolean(value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value));
}
export function shiftMonth(month: string, by: number): string {
  return addMonths(`${month}-01`, by).slice(0, 7);
}

export type MonthPoint = { month: string; income: number; spent: number };

export type FinanceOverview = {
  month: string;
  income: number;
  incomeLodging: number;
  incomePark: number;
  spent: number;
  net: number;
  /** Still to collect on confirmed stays and tickets, over all time. */
  outstanding: number;
  outstandingCount: number;
  byMethod: { method: PaymentMethod; amount: number }[];
  byCategory: { category: ExpenseCategory; amount: number }[];
  /** Twelve months ending with `month`, oldest first. */
  series: MonthPoint[];
};

const sumPayments = sql<number>`coalesce(sum(${payments.amountDzd}), 0)::int`;
const sumExpenses = sql<number>`coalesce(sum(${expenses.amountDzd}), 0)::int`;

export async function getFinanceOverview(month: string): Promise<FinanceOverview> {
  const db = getDb();
  const from = startOfMonth(`${month}-01`);
  const to = endOfMonth(from);
  const seriesFrom = addMonths(from, -11);
  const inMonth = and(
    isNull(payments.voidedAt),
    gte(payments.paidOn, from),
    lte(payments.paidOn, to),
  );

  const [byMethod, [lodging], [park], [spent], byCategory, paidSeries, spentSeries, outstanding] =
    await Promise.all([
      db
        .select({ method: payments.method, amount: sumPayments })
        .from(payments)
        .where(inMonth)
        .groupBy(payments.method),
      db
        .select({ n: sumPayments })
        .from(payments)
        .where(and(inMonth, sql`${payments.reservationId} is not null`)),
      db
        .select({ n: sumPayments })
        .from(payments)
        .where(and(inMonth, sql`${payments.dayPassId} is not null`)),
      db
        .select({ n: sumExpenses })
        .from(expenses)
        .where(
          and(isNull(expenses.voidedAt), gte(expenses.spentOn, from), lte(expenses.spentOn, to)),
        ),
      db
        .select({ category: expenses.category, amount: sumExpenses })
        .from(expenses)
        .where(
          and(isNull(expenses.voidedAt), gte(expenses.spentOn, from), lte(expenses.spentOn, to)),
        )
        .groupBy(expenses.category),
      db
        .select({ month: sql<string>`to_char(${payments.paidOn}, 'YYYY-MM')`, n: sumPayments })
        .from(payments)
        .where(
          and(
            isNull(payments.voidedAt),
            gte(payments.paidOn, seriesFrom),
            lte(payments.paidOn, to),
          ),
        )
        .groupBy(sql`1`),
      db
        .select({ month: sql<string>`to_char(${expenses.spentOn}, 'YYYY-MM')`, n: sumExpenses })
        .from(expenses)
        .where(
          and(
            isNull(expenses.voidedAt),
            gte(expenses.spentOn, seriesFrom),
            lte(expenses.spentOn, to),
          ),
        )
        .groupBy(sql`1`),
      getOutstanding(),
    ]);

  const incomeBy = new Map(paidSeries.map((r) => [r.month, r.n]));
  const spentBy = new Map(spentSeries.map((r) => [r.month, r.n]));
  const series: MonthPoint[] = Array.from({ length: 12 }, (_, i) => {
    const m = shiftMonth(month, i - 11);
    return { month: m, income: incomeBy.get(m) ?? 0, spent: spentBy.get(m) ?? 0 };
  });
  const income = byMethod.reduce((sum, r) => sum + r.amount, 0);
  const spentTotal = spent?.n ?? 0;

  return {
    month,
    income,
    incomeLodging: lodging?.n ?? 0,
    incomePark: park?.n ?? 0,
    spent: spentTotal,
    net: income - spentTotal,
    outstanding: outstanding.reduce((sum, r) => sum + r.remaining, 0),
    outstandingCount: outstanding.length,
    byMethod: byMethod.sort((a, b) => b.amount - a.amount),
    byCategory: byCategory.sort((a, b) => b.amount - a.amount),
    series,
  };
}

export type OutstandingRow = {
  kind: "reservation" | "day_pass";
  id: string;
  reference: string;
  fullName: string;
  /** Stay arrival / visit date. */
  date: string;
  total: number;
  paid: number;
  remaining: number;
};

/** Confirmed stays and tickets that are not paid in full, oldest date first. */
export async function getOutstanding(): Promise<OutstandingRow[]> {
  const db = getDb();
  const paidRes = sql<number>`coalesce((select sum(p.amount_dzd) from payments p
    where p.reservation_id = ${reservations.id} and p.voided_at is null), 0)::int`;
  const paidPass = sql<number>`coalesce((select sum(p.amount_dzd) from payments p
    where p.day_pass_id = ${dayPassRequests.id} and p.voided_at is null), 0)::int`;

  const [res, pass] = await Promise.all([
    db
      .select({
        id: reservations.id,
        reference: reservations.reference,
        fullName: reservations.fullName,
        date: reservations.checkIn,
        total: sql<number>`${reservations.quotedTotalDzd}`,
        paid: paidRes,
      })
      .from(reservations)
      .where(
        and(
          inArray(reservations.status, [...BILLABLE_RESERVATION]),
          sql`${reservations.quotedTotalDzd} is not null`,
          sql`${reservations.quotedTotalDzd} > ${paidRes}`,
        ),
      )
      .orderBy(asc(reservations.checkIn)),
    db
      .select({
        id: dayPassRequests.id,
        reference: dayPassRequests.reference,
        fullName: dayPassRequests.fullName,
        date: dayPassRequests.visitDate,
        total: dayPassRequests.estimatedTotalDzd,
        paid: paidPass,
      })
      .from(dayPassRequests)
      .where(
        and(
          inArray(dayPassRequests.status, [...BILLABLE_DAY_PASS]),
          sql`${dayPassRequests.estimatedTotalDzd} > ${paidPass}`,
        ),
      )
      .orderBy(asc(dayPassRequests.visitDate)),
  ]);

  return [
    ...res.map((r) => ({ ...r, kind: "reservation" as const })),
    ...pass.map((r) => ({ ...r, kind: "day_pass" as const })),
  ]
    .map((r) => ({ ...r, remaining: r.total - r.paid }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export type LedgerEntry =
  | {
      type: "payment";
      id: string;
      date: string;
      createdAt: Date;
      amount: number;
      method: PaymentMethod;
      reference: string;
      who: string;
      note: string | null;
      voided: { reason: string | null; by: string | null } | null;
    }
  | {
      type: "expense";
      id: string;
      date: string;
      createdAt: Date;
      amount: number;
      category: ExpenseCategory;
      label: string;
      note: string | null;
      voided: { reason: string | null; by: string | null } | null;
    };

/** Every payment and expense of a month, newest first. Voided entries are kept, flagged. */
export async function getLedger(month: string): Promise<LedgerEntry[]> {
  const db = getDb();
  const from = startOfMonth(`${month}-01`);
  const to = endOfMonth(from);
  const [pay, exp] = await Promise.all([
    db
      .select({
        id: payments.id,
        date: payments.paidOn,
        createdAt: payments.createdAt,
        amount: payments.amountDzd,
        method: payments.method,
        note: payments.note,
        voidedAt: payments.voidedAt,
        voidReason: payments.voidReason,
        resRef: reservations.reference,
        resName: reservations.fullName,
        passRef: dayPassRequests.reference,
        passName: dayPassRequests.fullName,
        voidedByName: sql<
          string | null
        >`(select u.name from "user" u where u.id = ${payments.voidedBy})`,
      })
      .from(payments)
      .leftJoin(reservations, eq(reservations.id, payments.reservationId))
      .leftJoin(dayPassRequests, eq(dayPassRequests.id, payments.dayPassId))
      .where(and(gte(payments.paidOn, from), lte(payments.paidOn, to)))
      .orderBy(desc(payments.paidOn), desc(payments.createdAt)),
    db
      .select({
        id: expenses.id,
        date: expenses.spentOn,
        createdAt: expenses.createdAt,
        amount: expenses.amountDzd,
        category: expenses.category,
        label: expenses.label,
        note: expenses.note,
        voidedAt: expenses.voidedAt,
        voidReason: expenses.voidReason,
        voidedByName: sql<
          string | null
        >`(select u.name from "user" u where u.id = ${expenses.voidedBy})`,
      })
      .from(expenses)
      .where(and(gte(expenses.spentOn, from), lte(expenses.spentOn, to)))
      .orderBy(desc(expenses.spentOn), desc(expenses.createdAt)),
  ]);

  const entries: LedgerEntry[] = [
    ...pay.map((p): LedgerEntry => ({
      type: "payment",
      id: p.id,
      date: p.date,
      createdAt: p.createdAt,
      amount: p.amount,
      method: p.method,
      reference: p.resRef ?? p.passRef ?? "",
      who: p.resName ?? p.passName ?? "",
      note: p.note,
      voided: p.voidedAt ? { reason: p.voidReason, by: p.voidedByName } : null,
    })),
    ...exp.map((e): LedgerEntry => ({
      type: "expense",
      id: e.id,
      date: e.date,
      createdAt: e.createdAt,
      amount: e.amount,
      category: e.category,
      label: e.label,
      note: e.note,
      voided: e.voidedAt ? { reason: e.voidReason, by: e.voidedByName } : null,
    })),
  ];
  return entries.sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.getTime() - a.createdAt.getTime(),
  );
}

export type ReservationMoney = {
  total: number | null;
  paid: number;
  payments: {
    id: string;
    amount: number;
    method: PaymentMethod;
    paidOn: string;
    note: string | null;
    voided: boolean;
  }[];
};

export async function getReservationMoney(
  reservationId: string,
  total: number | null,
): Promise<ReservationMoney> {
  const rows = await getDb()
    .select({
      id: payments.id,
      amount: payments.amountDzd,
      method: payments.method,
      paidOn: payments.paidOn,
      note: payments.note,
      voidedAt: payments.voidedAt,
    })
    .from(payments)
    .where(eq(payments.reservationId, reservationId))
    .orderBy(asc(payments.paidOn), asc(payments.createdAt));
  const list = rows.map((r) => ({ ...r, voided: r.voidedAt !== null }));
  return {
    total,
    paid: list.filter((p) => !p.voided).reduce((sum, p) => sum + p.amount, 0),
    payments: list,
  };
}
