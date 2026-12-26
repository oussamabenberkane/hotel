import { z } from "zod";
import { expenseCategory, paymentMethod } from "@/lib/db/schema/finance";
import { isoDate } from "./booking";

const id = z.uuid();
const amount = z.number().int().min(1).max(100_000_000);

export const recordPaymentSchema = z
  .object({
    reservationId: id.optional(),
    dayPassId: id.optional(),
    amountDzd: amount,
    method: z.enum(paymentMethod.enumValues),
    paidOn: isoDate,
    note: z.string().trim().max(300).optional(),
  })
  .refine((v) => Boolean(v.reservationId) !== Boolean(v.dayPassId), {
    path: ["reservationId"],
    message: "Un paiement concerne une réservation ou un billet journée.",
  });

export const voidSchema = z.object({
  id,
  reason: z.string().trim().min(3, "Indiquez la raison.").max(300),
});

export const addExpenseSchema = z.object({
  spentOn: isoDate,
  amountDzd: amount,
  category: z.enum(expenseCategory.enumValues),
  label: z.string().trim().min(2, "Décrivez la dépense.").max(120),
  note: z.string().trim().max(300).optional(),
});
