"use server";

import { requirePermission } from "@/lib/authz";
import { addExpense, recordPayment, voidExpense, voidPayment } from "@/lib/domain/finance";
import { addExpenseSchema, recordPaymentSchema, voidSchema } from "@/lib/validation/finance";
import { runAction } from "./result";

/** Every finance action is owner only (finances.manage), checked here and never in the client. */
export async function recordPaymentAction(input: unknown) {
  return runAction(async () => {
    const actor = await requirePermission("finances.manage");
    const row = await recordPayment(recordPaymentSchema.parse(input), actor);
    return { id: row.id };
  });
}

export async function voidPaymentAction(input: unknown) {
  return runAction(async () => {
    const actor = await requirePermission("finances.manage");
    const { id, reason } = voidSchema.parse(input);
    await voidPayment(id, reason, actor);
  });
}

export async function addExpenseAction(input: unknown) {
  return runAction(async () => {
    const actor = await requirePermission("finances.manage");
    const row = await addExpense(addExpenseSchema.parse(input), actor);
    return { id: row.id };
  });
}

export async function voidExpenseAction(input: unknown) {
  return runAction(async () => {
    const actor = await requirePermission("finances.manage");
    const { id, reason } = voidSchema.parse(input);
    await voidExpense(id, reason, actor);
  });
}
