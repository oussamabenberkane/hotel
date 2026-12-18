"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/authz";
import {
  ASSIGNABLE_ROLES,
  createStaffMember,
  generateTemporaryPassword,
  newStaffSchema,
  resetStaffPassword,
  setUserActive,
} from "@/lib/domain/users";
import { setUserActiveSchema } from "@/lib/validation/admin";
import { runAction } from "./result";

const newStaffMemberSchema = newStaffSchema.omit({ password: true }).extend({
  role: z.enum(ASSIGNABLE_ROLES),
});

/**
 * Owner only. Creates an admin or a receptionist with a generated temporary password, returned
 * ONCE in this result (it is not stored in clear and cannot be read again).
 */
export async function createStaffAction(input: unknown) {
  return runAction(async () => {
    const actor = await requirePermission("users.manage");
    const { role, ...data } = newStaffMemberSchema.parse(input);
    const password = generateTemporaryPassword();
    const created = await createStaffMember({ ...data, password }, role, actor);
    return { id: created.id, email: created.email, password };
  });
}

/** Owner only. New temporary password for an admin or receptionist, shown once. */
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
