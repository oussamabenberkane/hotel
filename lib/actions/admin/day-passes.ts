"use server";

import { requirePermission } from "@/lib/authz";
import { transitionDayPass } from "@/lib/domain/day-passes";
import { transitionDayPassSchema } from "@/lib/validation/admin";
import { runAction } from "./result";

export async function transitionDayPassAction(input: unknown) {
  return runAction(async () => {
    const actor = await requirePermission("daypasses.handle");
    const { id, to } = transitionDayPassSchema.parse(input);
    const row = await transitionDayPass(id, to, actor);
    return { id: row.id, status: row.status };
  });
}
