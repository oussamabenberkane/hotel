import { eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { site } from "@/content/site";
import { getDb, type DbOrTx } from "@/lib/db";
import { hotelSettings, settingsAudit } from "@/lib/db/schema";
import type { Actor } from "./actor";

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Heure attendue : HH:MM.");
const mmdd = z.string().regex(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, "Date attendue : MM-JJ.");
const dzd = z.number().int().min(0).max(100_000_000);

/** One Zod schema per key: nothing unvalidated is ever stored or read back. */
export const settingSchemas = {
  "park.daily_capacity": z.number().int().min(1).max(100_000),
  "park.season": z.object({ open: mmdd, close: mmdd }),
  "park.hours": z.object({ open: hhmm, close: hhmm }),
  "daypass.prices": z.object({ adult: dzd, child: dzd, family: dzd }),
  "hotel.check_in_time": hhmm,
  "hotel.check_out_time": hhmm,
} as const;

export type SettingKey = keyof typeof settingSchemas;
export type SettingValue<K extends SettingKey> = z.infer<(typeof settingSchemas)[K]>;
export const SETTING_KEYS = Object.keys(settingSchemas) as SettingKey[];

export function isSettingKey(key: string): key is SettingKey {
  return key in settingSchemas;
}

/** Used when a key is missing (and by the landing page when the database is down). */
export const settingDefaults: { [K in SettingKey]: SettingValue<K> } = {
  "park.daily_capacity": 600, // VERIFY: real daily capacity of the park
  "park.season": { open: "06-01", close: "09-30" }, // VERIFY
  "park.hours": { open: "10:00", close: "18:00" }, // VERIFY
  "daypass.prices": { ...site.prices.dayPasses },
  "hotel.check_in_time": site.times.checkIn,
  "hotel.check_out_time": site.times.checkOut,
};

export async function getSetting<K extends SettingKey>(
  db: DbOrTx,
  key: K,
): Promise<SettingValue<K>> {
  const [row] = await db
    .select({ value: hotelSettings.value })
    .from(hotelSettings)
    .where(eq(hotelSettings.key, key));
  return parseStored(key, row?.value);
}

export async function getSettings<K extends SettingKey>(
  db: DbOrTx,
  keys: readonly K[],
): Promise<{ [P in K]: SettingValue<P> }> {
  const rows = await db
    .select({ key: hotelSettings.key, value: hotelSettings.value })
    .from(hotelSettings)
    .where(inArray(hotelSettings.key, [...keys]));
  const byKey = new Map(rows.map((row) => [row.key, row.value]));
  const result: Record<string, unknown> = {};
  for (const key of keys) result[key] = parseStored(key, byKey.get(key));
  return result as { [P in K]: SettingValue<P> };
}

function parseStored<K extends SettingKey>(key: K, stored: unknown): SettingValue<K> {
  if (stored === undefined) return settingDefaults[key];
  const parsed = settingSchemas[key].safeParse(stored);
  if (parsed.success) return parsed.data as SettingValue<K>;
  console.error(`hotel_settings[${key}] is invalid, using the default`, parsed.error.issues);
  return settingDefaults[key];
}

/** Validates against the key's schema, then upserts. Authorization is the caller's job. */
export async function setSetting<K extends SettingKey>(
  db: DbOrTx,
  key: K,
  value: unknown,
): Promise<SettingValue<K>> {
  const parsed = settingSchemas[key].parse(value) as SettingValue<K>;
  await db
    .insert(hotelSettings)
    .values({ key, value: parsed })
    .onConflictDoUpdate({
      target: hotelSettings.key,
      set: { value: parsed, updatedAt: sql`now()` },
    });
  return parsed;
}

/**
 * Owner-facing update: validates, stores and writes one settings_audit row (old and
 * new value) in the same transaction. An unchanged value writes nothing.
 */
export async function updateSetting<K extends SettingKey>(
  key: K,
  value: unknown,
  actor: Actor,
): Promise<SettingValue<K>> {
  return getDb().transaction(async (tx) => {
    const before = await getSetting(tx, key);
    const after = await setSetting(tx, key, value);
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      await tx
        .insert(settingsAudit)
        .values({ key, oldValue: before, newValue: after, actorUserId: actor.id });
    }
    return after;
  });
}
