"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { requireSignedIn } from "@/lib/authz";
import { changeOwnPassword } from "@/lib/domain/users";
import { runAction } from "./result";

const input = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(1).max(128),
});

/**
 * Any signed-in staff member, including one who must still replace a temporary password (this is
 * the only action besides sign-out that is open to them). Clears the flag on success.
 */
export async function changePasswordAction(raw: unknown) {
  return runAction(async () => {
    const me = await requireSignedIn();
    const { currentPassword, newPassword } = input.parse(raw);
    await changeOwnPassword(me.id, currentPassword, newPassword, await headers());
  });
}
