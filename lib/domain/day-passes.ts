import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { getDb, type DbOrTx } from "@/lib/db";
import { dayPassRequests, type DayPassRequest, type DayPassStatus } from "@/lib/db/schema";
import { safeNotify, type NotifyEvent } from "@/lib/notify";
import type { DayPassData as DayPassInput } from "@/lib/validation/day-pass";
import type { Actor } from "./actor";
import { DomainError } from "./errors";
import { fitsDailyCapacity, isInSeason } from "./park";
import { estimateDayPassTotal } from "./pricing";
import { nextReference } from "./references";
import { getSettings } from "./settings";
import { assertDayPassTransition, CAPACITY_COUNTED_STATUSES } from "./state-machine";

/** Confirmed (and used) visitors for a date, optionally leaving one request out. */
export async function confirmedVisitors(
  db: DbOrTx,
  visitDate: string,
  excludeId?: string,
): Promise<number> {
  const [row] = await db
    .select({
      n: sql<string>`coalesce(sum(${dayPassRequests.adults} + ${dayPassRequests.children}), 0)`,
    })
    .from(dayPassRequests)
    .where(
      and(
        eq(dayPassRequests.visitDate, visitDate),
        inArray(dayPassRequests.status, [...CAPACITY_COUNTED_STATUSES]),
        excludeId ? ne(dayPassRequests.id, excludeId) : undefined,
      ),
    );
  return Number(row?.n ?? 0);
}

/** Creates a pending day-pass request with its estimated total (integer DZD). */
export async function createDayPassRequest(
  input: DayPassInput,
  ipHash: string | null,
): Promise<DayPassRequest> {
  const db = getDb();
  const settings = await getSettings(db, ["daypass.prices", "park.season"]);
  if (!isInSeason(input.visitDate, settings["park.season"])) {
    throw new DomainError("OUT_OF_SEASON", "Le parc est fermé à cette date.");
  }
  const estimated = estimateDayPassTotal(settings["daypass.prices"], input.adults, input.children);

  const created = await db.transaction(async (tx) => {
    const reference = await nextReference(tx, "AQP");
    const [row] = await tx
      .insert(dayPassRequests)
      .values({
        reference,
        visitDate: input.visitDate,
        adults: input.adults,
        children: input.children,
        fullName: input.fullName,
        email: input.email,
        phone: input.phone,
        message: input.message ?? null,
        estimatedTotalDzd: estimated,
        ipHash,
      })
      .returning();
    if (!row) throw new Error("Insert returned no row");
    return row;
  });
  await safeNotify({ type: "day_pass.created", dayPass: created });
  return created;
}

const NOTIFY_ON: Partial<Record<DayPassStatus, NotifyEvent["type"]>> = {
  confirmed: "day_pass.confirmed",
  declined: "day_pass.declined",
};

/**
 * pending → confirmed | declined | cancelled, confirmed → used | cancelled.
 * Confirming checks the park season and that confirmed visitors for the date
 * plus this party stay within park.daily_capacity. An advisory lock per date
 * serializes concurrent confirmations for the same day.
 */
export async function transitionDayPass(
  id: string,
  to: DayPassStatus,
  actor: Actor,
): Promise<DayPassRequest> {
  const db = getDb();
  const updated = await db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(dayPassRequests)
      .where(eq(dayPassRequests.id, id))
      .for("update");
    if (!current) throw new DomainError("NOT_FOUND", "Demande introuvable.");
    assertDayPassTransition(current.status, to);

    if (to === "confirmed") {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext(${"daypass:" + current.visitDate}))`,
      );
      const settings = await getSettings(tx, ["park.season", "park.daily_capacity"]);
      if (!isInSeason(current.visitDate, settings["park.season"])) {
        throw new DomainError("OUT_OF_SEASON", "Cette date est hors saison du parc.");
      }
      const already = await confirmedVisitors(tx, current.visitDate, current.id);
      const party = current.adults + current.children;
      if (!fitsDailyCapacity(already, party, settings["park.daily_capacity"])) {
        throw new DomainError(
          "CAPACITY_EXCEEDED",
          `Capacité du parc dépassée à cette date (${already} déjà confirmés sur ${settings["park.daily_capacity"]}).`,
        );
      }
    }

    const [row] = await tx
      .update(dayPassRequests)
      .set({ status: to, updatedAt: new Date(), handledBy: actor.id })
      .where(eq(dayPassRequests.id, current.id))
      .returning();
    if (!row) throw new DomainError("NOT_FOUND", "Demande introuvable.");
    return row;
  });

  const eventType = NOTIFY_ON[to];
  if (eventType) await safeNotify({ type: eventType, dayPass: updated } as NotifyEvent);
  return updated;
}
