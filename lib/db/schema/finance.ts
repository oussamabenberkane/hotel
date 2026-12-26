import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { dayPassRequests } from "./day-passes";
import { reservations } from "./reservations";

export const paymentMethod = pgEnum("payment_method", ["cash", "card", "transfer", "baridimob"]);
export type PaymentMethod = (typeof paymentMethod.enumValues)[number];

export const expenseCategory = pgEnum("expense_category", [
  "salaries",
  "supplies",
  "utilities",
  "maintenance",
  "marketing",
  "taxes",
  "other",
]);
export type ExpenseCategory = (typeof expenseCategory.enumValues)[number];

/**
 * Money received from a guest, against ONE reservation or ONE day pass. Several payments per
 * booking (deposit, balance). Append-only: a mistake is voided (never deleted) and stays visible.
 */
export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reservationId: uuid("reservation_id").references(() => reservations.id, {
      onDelete: "restrict",
    }),
    dayPassId: uuid("day_pass_id").references(() => dayPassRequests.id, { onDelete: "restrict" }),
    /** Integer DZD, always positive. */
    amountDzd: integer("amount_dzd").notNull(),
    method: paymentMethod("method").notNull(),
    /** Local date (Africa/Algiers) the money was received. */
    paidOn: date("paid_on", { mode: "string" }).notNull(),
    note: text("note"),
    recordedBy: text("recorded_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    voidedBy: text("voided_by").references(() => user.id, { onDelete: "set null" }),
    voidReason: text("void_reason"),
  },
  (table) => [
    index("payments_paid_on_idx").on(table.paidOn),
    index("payments_reservation_idx").on(table.reservationId),
    index("payments_day_pass_idx").on(table.dayPassId),
    check("payments_amount_check", sql`${table.amountDzd} > 0`),
    check(
      "payments_one_target_check",
      sql`(${table.reservationId} is not null)::int + (${table.dayPassId} is not null)::int = 1`,
    ),
  ],
);

/** Money spent by the hotel. Same rule as payments: voided, never deleted. */
export const expenses = pgTable(
  "expenses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    spentOn: date("spent_on", { mode: "string" }).notNull(),
    amountDzd: integer("amount_dzd").notNull(),
    category: expenseCategory("category").notNull(),
    /** What it was for, e.g. "Facture électricité". */
    label: text("label").notNull(),
    note: text("note"),
    recordedBy: text("recorded_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    voidedBy: text("voided_by").references(() => user.id, { onDelete: "set null" }),
    voidReason: text("void_reason"),
  },
  (table) => [
    index("expenses_spent_on_idx").on(table.spentOn),
    check("expenses_amount_check", sql`${table.amountDzd} > 0`),
  ],
);

export type Payment = typeof payments.$inferSelect;
export type Expense = typeof expenses.$inferSelect;
