"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/authz";
import {
  createReceptionist,
  generateTemporaryPassword,
  newStaffSchema,
  resetStaffPassword,
  setUserActive,
} from "@/lib/domain/users";
import { setUserActiveSchema } from "@/lib/validation/admin";
import { runAction } from "./result";

const newReceptionistSchema = newStaffSchema.omit({ password: true });

/**
 * Owner only. Creates a receptionist with a generated temporary password, returned
 * ONCE in this result (it is not stored in clear and cannot be read again).
 */
export async function createReceptionistAction(input: unknown) {
  return runAction(async () => {
    const actor = await requirePermission("users.manage");
    const data = newReceptionistSchema.parse(input);
    const password = generateTemporaryPassword();
    const created = await createReceptionist({ ...data, password }, actor);
    return { id: created.id, email: created.email, password };
  });
}

/** Owner only. New temporary password for a receptionist, shown once. */
export async function resetPasswordAction(input: unknown) {
  return runAction(async () => {
    const actor = await requirePermission("users.manage");
    const { userId } = z.object({ userId: z.string().min(1).max(100) }).parse(input);
    return { password: await resetStaffPassword(userId, actor) };
  });
}

/** Owner only. Accounts are deactivated, never deleted. */
export async function setUserActiveAction(input: unknown) {
  return runAction(async () => {
    const actor = await requirePermission("users.manage");
    const { userId, isActive } = setUserActiveSchema.parse(input);
    await setUserActive(userId, isActive, actor);
  });
}
