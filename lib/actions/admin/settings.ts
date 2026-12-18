"use server";

import { revalidateTag } from "next/cache";
import { z } from "zod";
import { requirePermission } from "@/lib/authz";
import { CATALOG_TAG } from "@/lib/data/tags";
import { getDb } from "@/lib/db";
import { isSettingKey, setSetting } from "@/lib/domain/settings";
import { DomainError } from "@/lib/domain/errors";
import { runAction } from "./result";

const input = z.object({ key: z.string(), value: z.unknown() });

/** Owner only (settings and prices). The value is validated against the key's Zod schema. */
export async function updateSettingAction(raw: unknown) {
  return runAction(async () => {
    await requirePermission("settings.edit");
    const { key, value } = input.parse(raw);
    if (!isSettingKey(key)) throw new DomainError("INVALID_INPUT", "Réglage inconnu.");
    if (key === "daypass.prices") await requirePermission("prices.edit");
    await setSetting(getDb(), key, value);
    revalidateTag(CATALOG_TAG, { expire: 0 });
  });
}
