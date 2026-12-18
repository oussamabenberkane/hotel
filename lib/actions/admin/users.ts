"use server";

import { requirePermission } from "@/lib/authz";
import { createReceptionist, newStaffSchema, setUserActive } from "@/lib/domain/users";
import { setUserActiveSchema } from "@/lib/validation/admin";
import { runAction } from "./result";

/** Owner only. Receptionists cannot create users. */
export async function createReceptionistAction(input: unknown) {
  return runAction(async () => {
    const actor = await requirePermission("users.manage");
    const created = await createReceptionist(newStaffSchema.parse(input), actor);
    return { id: created.id, email: created.email };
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
