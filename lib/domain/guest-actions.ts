import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { todayInAlgiers } from "@/lib/dates";
import { getDb } from "@/lib/db";
import {
  reservationEvents,
  reservations,
  type DayPassRequest,
  type Reservation,
} from "@/lib/db/schema";
import { safeNotify } from "@/lib/notify";
import { guestActor } from "./actor";
import { transitionDayPass } from "./day-passes";
import { DomainError } from "./errors";
import {
  canGuestCancelDayPass,
  canGuestCancelReservation,
  canGuestNote,
  GUEST_NOTE_MAX,
} from "./guest-rules";
import { transitionReservation } from "./reservations";
import { LIMITS, throttle, throttleKey } from "./throttle";

/**
 * Everything a guest can DO with an access link. Each function receives the row the token
 * resolved to (the caller verified the token) and goes through the same domain functions as
 * staff, with a GuestActor that those functions restrict. Nothing here changes a status directly.
 */

type Ctx = { ipHash?: string | null; now?: Date };

const rateMessage = "Trop de tentatives. Réessayez dans une heure ou appelez l’hôtel.";

async function limitIp(
  bucket: string,
  ipHash: string | null | undefined,
  limit: { max: number; windowMs: number },
  now?: Date,
) {
  if (!ipHash) return;
  if (!(await throttle(getDb(), bucket, ipHash, limit.max, limit.windowMs, now))) {
    throw new DomainError("RATE_LIMITED", rateMessage);
  }
}

export async function cancelReservationAsGuest(
  reservation: Reservation,
  ctx: Ctx = {},
): Promise<Reservation> {
  const now = ctx.now ?? new Date();
  // Cheap early answer with the same rule the domain enforces under its row lock.
  if (!canGuestCancelReservation(reservation, todayInAlgiers(now))) {
    throw new DomainError(
      "INVALID_TRANSITION",
      "Cette réservation ne peut plus être annulée en ligne. Appelez l’hôtel.",
    );
  }
  await limitIp("cancel:ip", ctx.ipHash, LIMITS.cancelPerIp, now);
  return transitionReservation(reservation.id, "cancelled", guestActor(reservation.id), null, {
    now,
  });
}

export async function cancelDayPassAsGuest(
  dayPass: DayPassRequest,
  ctx: Ctx = {},
): Promise<DayPassRequest> {
  const now = ctx.now ?? new Date();
  if (!canGuestCancelDayPass(dayPass, todayInAlgiers(now))) {
    throw new DomainError(
      "INVALID_TRANSITION",
      "Ces billets ne peuvent plus être annulés en ligne. Appelez l’hôtel.",
    );
  }
  await limitIp("cancel:ip", ctx.ipHash, LIMITS.cancelPerIp, now);
  return transitionDayPass(dayPass.id, "cancelled", guestActor(dayPass.id), now);
}

export const guestNoteSchema = z
  .string()
  .trim()
  .min(1, "Écrivez votre message.")
  .max(GUEST_NOTE_MAX, `Votre message est trop long (${GUEST_NOTE_MAX} caractères maximum).`);

/** Stores a message to the hotel as a `guest_note` event (visible to staff) and tells the hotel. */
export async function addGuestNote(
  reservation: Reservation,
  text: string,
  ctx: Ctx = {},
): Promise<void> {
  const now = ctx.now ?? new Date();
  const parsed = guestNoteSchema.safeParse(text);
  if (!parsed.success) {
    throw new DomainError("INVALID_INPUT", parsed.error.issues[0]?.message ?? "Message invalide.");
  }
  if (!canGuestNote(reservation.status)) {
    throw new DomainError(
      "INVALID_TRANSITION",
      "Cette réservation n’accepte plus de messages. Appelez l’hôtel.",
    );
  }
  const db = getDb();
  if (
    !(await throttle(
      db,
      "note:subject",
      throttleKey(reservation.id),
      LIMITS.notePerSubject.max,
      LIMITS.notePerSubject.windowMs,
      now,
    ))
  ) {
    throw new DomainError("RATE_LIMITED", rateMessage);
  }
  await limitIp("note:ip", ctx.ipHash, LIMITS.notePerIp, now);
  await db.insert(reservationEvents).values({
    reservationId: reservation.id,
    actorUserId: null,
    type: "guest_note",
    note: parsed.data,
    createdAt: now,
  });
  await safeNotify({ type: "reservation.guest_note", reservation, note: parsed.data });
}

/** Staff opened the reservation: everything written so far counts as read. */
export async function markGuestNotesSeen(
  reservationId: string,
  now: Date = new Date(),
): Promise<void> {
  await getDb()
    .update(reservations)
    .set({ guestNotesSeenAt: now })
    .where(eq(reservations.id, reservationId));
}

/** Guest notes written after staff last looked (the inbox flag). */
export async function countUnreadGuestNotes(reservationId: string): Promise<number> {
  const [row] = await getDb()
    .select({ n: sql<number>`count(*)::int` })
    .from(reservationEvents)
    .innerJoin(reservations, eq(reservations.id, reservationEvents.reservationId))
    .where(
      and(
        eq(reservationEvents.reservationId, reservationId),
        eq(reservationEvents.type, "guest_note"),
        sql`${reservationEvents.createdAt} > coalesce(${reservations.guestNotesSeenAt}, '-infinity'::timestamptz)`,
      ),
    );
  return row?.n ?? 0;
}
