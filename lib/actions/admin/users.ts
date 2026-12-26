"use server";

import { requirePermission } from "@/lib/authz";
import { setUserActive } from "@/lib/domain/users";
import { setUserActiveSchema } from "@/lib/validation/admin";
import { runAction } from "./result";

/** Opens or closes an owner account. Accounts are deactivated, never deleted; former staff accounts stay closed. */
export async function setUserActiveAction(input: unknown) {
  return runAction(async () => {
    const actor = await requirePermission("users.manage");
    const { userId, isActive } = setUserActiveSchema.parse(input);
    await setUserActive(userId, isActive, actor);
  });
}
