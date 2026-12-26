import { and, eq, isNull, sql } from "drizzle-orm";
import { todayInAlgiers } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { dayPassRequests, expenses, payments, reservations } from "@/lib/db/schema";
import type { addExpenseSchema, recordPaymentSchema } from "@/lib/validation/finance";
import type { z } from "zod";
import type { Actor } from "./actor";
import { formatDA } from "@/lib/format";
import { DomainError } from "./errors";

/** Owner-only money rules. Callers have already passed requirePermission("finances.manage"). */

/** Statuses that can still receive money: a refused request owes nothing. */
const PAYABLE_RESERVATION = [
  "pending",
  "confirmed",
  "checked_in",
  "checked_out",
  "no_show",
] as const;
const PAYABLE_DAY_PASS = ["pending", "confirmed", "used"] as const;

export async function recordPayment(input: z.infer<typeof recordPaymentSchema>, actor: Actor) {
  if (input.paidOn > todayInAlgiers()) {
    throw new DomainError("INVALID_INPUT", "La date du paiement ne peut pas être dans le futur.");
  }
  const db = getDb();
  return db.transaction(async (tx) => {
    let total: number | null;
    if (input.reservationId) {
      const [row] = await tx
        .select({ status: reservations.status, total: reservations.quotedTotalDzd })
        .from(reservations)
        .where(eq(reservations.id, input.reservationId))
        .for("update");
      if (!row) throw new DomainError("NOT_FOUND", "Réservation introuvable.");
      if (!(PAYABLE_RESERVATION as readonly string[]).includes(row.status)) {
        throw new DomainError("INVALID_TRANSITION", "Cette réservation est refusée ou annulée.");
      }
      total = row.total;
    } else {
      const [row] = await tx
        .select({ status: dayPassRequests.status, total: dayPassRequests.estimatedTotalDzd })
        .from(dayPassRequests)
        .where(eq(dayPassRequests.id, input.dayPassId!))
        .for("update");
      if (!row) throw new DomainError("NOT_FOUND", "Billet introuvable.");
      if (!(PAYABLE_DAY_PASS as readonly string[]).includes(row.status)) {
        throw new DomainError("INVALID_TRANSITION", "Ce billet est refusé ou annulé.");
      }
      total = row.total;
    }

    if (total != null) {
      const [paid] = await tx
        .select({ n: sql<string>`coalesce(sum(${payments.amountDzd}), 0)` })
        .from(payments)
        .where(
          and(
            input.reservationId
              ? eq(payments.reservationId, input.reservationId)
              : eq(payments.dayPassId, input.dayPassId!),
            isNull(payments.voidedAt),
          ),
        );
      const remaining = total - Number(paid?.n ?? 0);
      if (input.amountDzd > remaining) {
        throw new DomainError(
          "INVALID_INPUT",
          remaining <= 0
            ? "Ce dossier est déjà entièrement payé."
            : `Le montant dépasse le reste à payer (${formatDA(remaining)}).`,
        );
      }
    }

    const [row] = await tx
      .insert(payments)
      .values({
        reservationId: input.reservationId ?? null,
        dayPassId: input.dayPassId ?? null,
        amountDzd: input.amountDzd,
        method: input.method,
        paidOn: input.paidOn,
        note: input.note || null,
        recordedBy: actor.id,
      })
      .returning();
    return row!;
  });
}

export async function voidPayment(id: string, reason: string, actor: Actor) {
  const [row] = await getDb()
    .update(payments)
    .set({ voidedAt: new Date(), voidedBy: actor.id, voidReason: reason })
    .where(and(eq(payments.id, id), isNull(payments.voidedAt)))
    .returning({ id: payments.id });
  if (!row) throw new DomainError("NOT_FOUND", "Paiement introuvable ou déjà annulé.");
}

export async function addExpense(input: z.infer<typeof addExpenseSchema>, actor: Actor) {
  if (input.spentOn > todayInAlgiers()) {
    throw new DomainError("INVALID_INPUT", "La date de la dépense ne peut pas être dans le futur.");
  }
  const [row] = await getDb()
    .insert(expenses)
    .values({
      spentOn: input.spentOn,
      amountDzd: input.amountDzd,
      category: input.category,
      label: input.label,
      note: input.note || null,
      recordedBy: actor.id,
    })
    .returning();
  return row!;
}

export async function voidExpense(id: string, reason: string, actor: Actor) {
  const [row] = await getDb()
    .update(expenses)
    .set({ voidedAt: new Date(), voidedBy: actor.id, voidReason: reason })
    .where(and(eq(expenses.id, id), isNull(expenses.voidedAt)))
    .returning({ id: expenses.id });
  if (!row) throw new DomainError("NOT_FOUND", "Dépense introuvable ou déjà annulée.");
}
