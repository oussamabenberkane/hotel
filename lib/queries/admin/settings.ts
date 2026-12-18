import { desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { settingsAudit, user } from "@/lib/db/schema";
import { getSettings, SETTING_KEYS } from "@/lib/domain/settings";

export type AuditEntry = {
  id: string;
  key: string;
  oldValue: unknown;
  newValue: unknown;
  actorName: string | null;
  createdAt: Date;
};

export async function getSettingsScreen() {
  const db = getDb();
  const [settings, audit] = await Promise.all([
    getSettings(db, SETTING_KEYS),
    db
      .select({
        id: settingsAudit.id,
        key: settingsAudit.key,
        oldValue: settingsAudit.oldValue,
        newValue: settingsAudit.newValue,
        actorName: user.name,
        createdAt: settingsAudit.createdAt,
      })
      .from(settingsAudit)
      .leftJoin(user, eq(user.id, settingsAudit.actorUserId))
      .orderBy(desc(settingsAudit.createdAt))
      .limit(15),
  ]);
  return { settings, audit: audit as AuditEntry[] };
}
