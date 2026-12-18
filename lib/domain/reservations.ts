import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { addDays, nightsBetween, todayInAlgiers } from "@/lib/dates";
import { getDb, type DbOrTx } from "@/lib/db";
import {
  reservationEvents,
  reservationRooms,
  reservations,
  roomTypes,
  rooms,
  type Reservation,
  type ReservationSource,
  type ReservationStatus,
  type RoomStatus,
} from "@/lib/db/schema";
import { safeNotify, type NotifyEvent } from "@/lib/notify";
import type { BookingData } from "@/lib/validation/booking";
import { isGuestActor, staffId, type Actor, type AnyActor } from "./actor";
import { normalizeGuestEmail } from "./email";
import { DomainError, pgErrorCode } from "./errors";
import { canGuestCancelReservation } from "./guest-rules";
import { newAccess } from "./guest-token";
import { loadAvailability } from "./inventory-availability";
import { quoteStay } from "./pricing";
import { nextReference } from "./references";
import { assertReservationTransition, ROOM_RELEASING_STATUSES } from "./state-machine";

type Tx = DbOrTx;

const STAY = (checkIn: string, checkOut: string) =>
  sql`daterange(${checkIn}::date, ${checkOut}::date, '[)')`;

async function logEvent(
  tx: Tx,
  event: {
    reservationId: string;
    actorUserId: string | null;
    type: string;
    fromStatus?: string | null;
    toStatus?: string | null;
    note?: string | null;
  },
) {
  await tx.insert(reservationEvents).values({
    reservationId: event.reservationId,
    actorUserId: event.actorUserId,
    type: event.type,
    fromStatus: event.fromStatus ?? null,
    toStatus: event.toStatus ?? null,
    note: event.note ?? null,
  });
}

async function lockReservation(tx: Tx, id: string): Promise<Reservation> {
  const [row] = await tx.select().from(reservations).where(eq(reservations.id, id)).for("update");
  if (!row) throw new DomainError("NOT_FOUND", "Réservation introuvable.");
  return row;
}

/** Serializes every availability decision for one room type. Always lock the reservation first. */
async function lockRoomType(tx: Tx, id: string) {
  const [row] = await tx.select().from(roomTypes).where(eq(roomTypes.id, id)).for("update");
  if (!row) throw new DomainError("NOT_FOUND", "Type de chambre introuvable.");
  return row;
}

async function activeRoomIds(tx: Tx, reservationId: string): Promise<string[]> {
  const rows = await tx
    .select({ roomId: reservationRooms.roomId })
    .from(reservationRooms)
    .where(
      and(eq(reservationRooms.reservationId, reservationId), eq(reservationRooms.active, true)),
    );
  return rows.map((row) => row.roomId);
}

async function setRoomsStatus(tx: Tx, roomIds: string[], status: RoomStatus) {
  if (roomIds.length === 0) return;
  await tx.update(rooms).set({ status, updatedAt: new Date() }).where(inArray(rooms.id, roomIds));
}

/** Maps the database's last line of defence (exclusion constraint) to a business error. */
async function guardRoomConflict<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (pgErrorCode(error) === "23P01") {
      throw new DomainError("ROOM_CONFLICT", "Une de ces chambres est déjà occupée sur ces dates.");
    }
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Creation (public booking request)
// ---------------------------------------------------------------------------

export type CreatedReservation = { reservation: Reservation; roomName: string | null };

/** Inserts a pending request. Pending requests never block availability. */
export async function createReservation(
  input: Pick<
    BookingData,
    "fullName" | "email" | "phone" | "checkIn" | "checkOut" | "adults" | "children" | "message"
  > & { roomTypeId: string | null; roomsCount?: number; ipHash?: string | null },
): Promise<CreatedReservation> {
  const db = getDb();
  const created = await db.transaction(async (tx) => {
    const reference = await nextReference(tx, "AQH");
    const [row] = await tx
      .insert(reservations)
      .values({
        reference,
        fullName: input.fullName,
        email: input.email,
        phone: input.phone,
        checkIn: input.checkIn,
        checkOut: input.checkOut,
        adults: input.adults,
        children: input.children,
        roomTypeId: input.roomTypeId,
        roomsCount: input.roomsCount ?? 1,
        message: input.message ?? null,
        ipHash: input.ipHash ?? null,
        ...newAccess("reservation", input.checkOut),
      })
      .returning();
    if (!row) throw new Error("Insert returned no row");
    await logEvent(tx, {
      reservationId: row.id,
      actorUserId: null,
      type: "created",
      toStatus: "pending",
    });
    const roomName = input.roomTypeId
      ? ((
          await tx
            .select({ name: roomTypes.name })
            .from(roomTypes)
            .where(eq(roomTypes.id, input.roomTypeId))
        )[0]?.name ?? null)
      : null;
    return { reservation: row, roomName };
  });
  await safeNotify({ type: "reservation.created", reservation: created.reservation });
  return created;
}

// ---------------------------------------------------------------------------
// The state machine: the ONE place a reservation status changes
// ---------------------------------------------------------------------------

export type TransitionOptions = {
  /** Confirming: overrides the computed quote (integer DZD). */
  quotedTotalDzd?: number;
  /** Confirming: assign these rooms right away. */
  roomIds?: string[];
  /** Confirming: pick free rooms automatically (lowest numbers first). */
  autoAssign?: boolean;
  /** Clock override (tests). Decides whether a check-out is early. */
  now?: Date;
};

const NOTIFY_ON: Partial<Record<ReservationStatus, NotifyEvent["type"]>> = {
  confirmed: "reservation.confirmed",
  declined: "reservation.declined",
  cancelled: "reservation.cancelled",
};

/**
 * Moves a reservation to `to`, enforcing:
 *   pending → confirmed | declined | cancelled
 *   confirmed → checked_in | cancelled | no_show
 *   checked_in → checked_out
 * Anything else throws DomainError("INVALID_TRANSITION"). Every change writes a
 * reservation_events row in the same transaction.
 *
 * Confirming locks the room type row, re-checks availability ≥ rooms_count,
 * stores the quote and optionally assigns rooms, so two concurrent
 * confirmations of the last free room cannot both succeed.
 * Authorization is the caller's job (requireRole in the server action).
 */
export async function transitionReservation(
  id: string,
  to: ReservationStatus,
  actor: AnyActor,
  note?: string | null,
  options: TransitionOptions = {},
): Promise<Reservation> {
  const db = getDb();
  const updated = await guardRoomConflict(() =>
    db.transaction(async (tx) => {
      const current = await lockReservation(tx, id);
      assertReservationTransition(current.status, to);

      // A guest (access link) may only cancel their own reservation, and only while the rules allow.
      if (isGuestActor(actor)) {
        if (actor.subjectId !== current.id || to !== "cancelled") {
          throw new DomainError("INVALID_TRANSITION", "Action non autorisée.");
        }
        if (!canGuestCancelReservation(current, todayInAlgiers(options.now))) {
          throw new DomainError(
            "INVALID_TRANSITION",
            "Cette réservation ne peut plus être annulée en ligne. Appelez l’hôtel.",
          );
        }
      }

      const patch: Partial<typeof reservations.$inferInsert> = {
        status: to,
        updatedAt: new Date(),
        ...(isGuestActor(actor) ? {} : { handledBy: actor.id }),
      };

      if (to === "confirmed") {
        if (!current.roomTypeId) {
          throw new DomainError(
            "MISSING_ROOM_TYPE",
            "Choisissez un type de chambre avant de confirmer.",
          );
        }
        const type = await lockRoomType(tx, current.roomTypeId);
        if (!type.isActive) {
          throw new DomainError("NO_AVAILABILITY", "Ce type de chambre n’est plus proposé.");
        }
        const availability = await loadAvailability(
          tx,
          type.id,
          current.checkIn,
          current.checkOut,
          current.id,
        );
        if (availability.freeUnits < current.roomsCount) {
          throw new DomainError(
            "NO_AVAILABILITY",
            `Plus assez de chambres libres (${availability.freeUnits} disponible(s) pour ${current.roomsCount} demandée(s)).`,
          );
        }
        patch.quotedTotalDzd =
          options.quotedTotalDzd ??
          quoteStay(
            type.basePriceDzd,
            nightsBetween(current.checkIn, current.checkOut),
            current.roomsCount,
          );

        let toAssign = options.roomIds ?? [];
        if (!options.roomIds && options.autoAssign) {
          toAssign = availability.freeRooms
            .toSorted((a, b) => a.number.localeCompare(b.number, "fr", { numeric: true }))
            .slice(0, current.roomsCount)
            .map((room) => room.id);
        }
        if (toAssign.length > 0) {
          await holdRooms(
            tx,
            current,
            toAssign,
            availability.freeRooms.map((r) => r.id),
            staffId(actor),
          );
        }
      }

      if (to === "checked_in") {
        const assigned = await activeRoomIds(tx, current.id);
        if (assigned.length !== current.roomsCount) {
          throw new DomainError(
            "ROOMS_NOT_ASSIGNED",
            `Attribuez ${current.roomsCount} chambre(s) avant l’arrivée (${assigned.length} attribuée(s)).`,
          );
        }
        await setRoomsStatus(tx, assigned, "occupied");
      }

      let earlyNote: string | null = null;
      if (to === "checked_out") {
        const assigned = await activeRoomIds(tx, current.id);
        const today = todayInAlgiers(options.now);
        if (today < current.checkOut) {
          // Early departure: the stay ends today (at least one night), the rest is freed.
          const newCheckOut = [today, addDays(current.checkIn, 1)].reduce((a, b) =>
            a > b ? a : b,
          );
          if (newCheckOut < current.checkOut) {
            patch.checkOut = newCheckOut;
            await tx
              .update(reservationRooms)
              .set({ stay: STAY(current.checkIn, newCheckOut) })
              .where(
                and(
                  eq(reservationRooms.reservationId, current.id),
                  eq(reservationRooms.active, true),
                ),
              );
            earlyNote = `${current.checkOut} → ${newCheckOut}`;
          }
        }
        await setRoomsStatus(tx, assigned, "cleaning");
      }

      if (ROOM_RELEASING_STATUSES.includes(to)) {
        await tx
          .update(reservationRooms)
          .set({ active: false })
          .where(
            and(eq(reservationRooms.reservationId, current.id), eq(reservationRooms.active, true)),
          );
      }

      const [row] = await tx
        .update(reservations)
        .set(patch)
        .where(eq(reservations.id, current.id))
        .returning();
      if (!row) throw new DomainError("NOT_FOUND", "Réservation introuvable.");

      await logEvent(tx, {
        reservationId: current.id,
        actorUserId: staffId(actor),
        type: "status_changed",
        fromStatus: current.status,
        toStatus: to,
        note: isGuestActor(actor) ? "Annulée par le client (lien d’accès)" : (note ?? null),
      });
      if (earlyNote) {
        await logEvent(tx, {
          reservationId: current.id,
          actorUserId: staffId(actor),
          type: "early_check_out",
          note: earlyNote,
        });
      }
      return row;
    }),
  );

  const eventType = NOTIFY_ON[to];
  if (eventType) {
    await safeNotify({
      type: eventType,
      reservation: updated,
      ...(isGuestActor(actor) ? { byGuest: true } : {}),
    } as NotifyEvent);
  }
  return updated;
}

// ---------------------------------------------------------------------------
// Room assignment
// ---------------------------------------------------------------------------

async function holdRooms(
  tx: Tx,
  reservation: Reservation,
  roomIds: string[],
  freeRoomIds: string[],
  actorId: string | null,
): Promise<void> {
  const unique = [...new Set(roomIds)];
  const already = await activeRoomIds(tx, reservation.id);
  if (already.length + unique.length > reservation.roomsCount) {
    throw new DomainError(
      "ROOM_CONFLICT",
      `Cette réservation porte sur ${reservation.roomsCount} chambre(s) seulement.`,
    );
  }
  const found = await tx
    .select({ id: rooms.id, roomTypeId: rooms.roomTypeId })
    .from(rooms)
    .where(inArray(rooms.id, unique));
  if (
    found.length !== unique.length ||
    found.some((r) => r.roomTypeId !== reservation.roomTypeId)
  ) {
    throw new DomainError(
      "ROOM_CONFLICT",
      "Chambre inconnue ou d’un autre type que la réservation.",
    );
  }
  const free = new Set(freeRoomIds);
  if (unique.some((roomId) => !free.has(roomId))) {
    throw new DomainError("ROOM_CONFLICT", "Une de ces chambres n’est pas libre sur ces dates.");
  }
  await tx.insert(reservationRooms).values(
    unique.map((roomId) => ({
      reservationId: reservation.id,
      roomId,
      stay: STAY(reservation.checkIn, reservation.checkOut),
    })),
  );
  const numbers = await tx.select({ n: rooms.number }).from(rooms).where(inArray(rooms.id, unique));
  await logEvent(tx, {
    reservationId: reservation.id,
    actorUserId: actorId,
    type: "rooms_assigned",
    note: numbers.map((r) => r.n).join(", "),
  });
}

/** Assigns specific rooms to a confirmed (or checked-in) reservation. */
export async function assignRooms(
  reservationId: string,
  roomIds: string[],
  actor: Actor,
): Promise<void> {
  const db = getDb();
  await guardRoomConflict(() =>
    db.transaction(async (tx) => {
      const current = await lockReservation(tx, reservationId);
      if (current.status !== "confirmed" && current.status !== "checked_in") {
        throw new DomainError(
          "INVALID_TRANSITION",
          "Les chambres ne s’attribuent qu’à une réservation confirmée.",
        );
      }
      if (!current.roomTypeId) {
        throw new DomainError("MISSING_ROOM_TYPE", "Cette réservation n’a pas de type de chambre.");
      }
      await lockRoomType(tx, current.roomTypeId);
      const availability = await loadAvailability(
        tx,
        current.roomTypeId,
        current.checkIn,
        current.checkOut,
        current.id,
      );
      const newCount = new Set(roomIds).size;
      if (availability.freeUnits < newCount) {
        throw new DomainError(
          "NO_AVAILABILITY",
          "Pas assez de chambres libres pour cette attribution.",
        );
      }
      await holdRooms(
        tx,
        current,
        roomIds,
        availability.freeRooms.map((r) => r.id),
        actor.id,
      );
      await tx
        .update(reservations)
        .set({ updatedAt: new Date(), handledBy: actor.id })
        .where(eq(reservations.id, current.id));
    }),
  );
}

/** Releases specific rooms of a confirmed reservation (the hold becomes inactive, nothing is deleted). */
export async function unassignRooms(
  reservationId: string,
  roomIds: string[],
  actor: Actor,
): Promise<void> {
  const db = getDb();
  await db.transaction(async (tx) => {
    const current = await lockReservation(tx, reservationId);
    if (current.status !== "confirmed") {
      throw new DomainError(
        "INVALID_TRANSITION",
        "Seules les chambres d’une réservation confirmée peuvent être retirées.",
      );
    }
    const released = await tx
      .update(reservationRooms)
      .set({ active: false })
      .where(
        and(
          eq(reservationRooms.reservationId, current.id),
          eq(reservationRooms.active, true),
          inArray(reservationRooms.roomId, roomIds),
        ),
      )
      .returning({ roomId: reservationRooms.roomId });
    if (released.length === 0) return;
    const numbers = await tx
      .select({ n: rooms.number })
      .from(rooms)
      .where(
        inArray(
          rooms.id,
          released.map((r) => r.roomId),
        ),
      )
      .orderBy(asc(rooms.number));
    await tx
      .update(reservations)
      .set({ updatedAt: new Date(), handledBy: actor.id })
      .where(eq(reservations.id, current.id));
    await logEvent(tx, {
      reservationId: current.id,
      actorUserId: actor.id,
      type: "rooms_released",
      note: numbers.map((r) => r.n).join(", "),
    });
  });
}

function algiersStamp(now: Date): string {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Africa/Algiers",
    dateStyle: "short",
    timeStyle: "short",
  }).format(now);
  return `[${parts}]`;
}

/** Appends a line to the internal notes (never shown to guests). The audit trail keeps who wrote it. */
export async function addInternalNote(
  reservationId: string,
  note: string,
  actor: Actor,
  now: Date = new Date(),
): Promise<void> {
  const text = note.trim();
  if (!text) throw new DomainError("INVALID_INPUT", "La note est vide.");
  const db = getDb();
  await db.transaction(async (tx) => {
    const current = await lockReservation(tx, reservationId);
    const line = `${algiersStamp(now)} ${text}`;
    await tx
      .update(reservations)
      .set({
        internalNotes: current.internalNotes ? `${current.internalNotes}\n${line}` : line,
        updatedAt: now,
      })
      .where(eq(reservations.id, current.id));
    await logEvent(tx, {
      reservationId: current.id,
      actorUserId: actor.id,
      type: "note_added",
      note: text,
    });
  });
}

/**
 * Sets or changes the room type of a request that has none yet (or the wrong
 * one): a pending request, or a confirmed one that holds no room. Changing the
 * type of a confirmed reservation re-checks availability and fills the quote.
 */
export async function setReservationRoomType(
  reservationId: string,
  roomTypeId: string,
  actor: Actor,
): Promise<void> {
  const db = getDb();
  await db.transaction(async (tx) => {
    const current = await lockReservation(tx, reservationId);
    const confirmedWithoutRooms =
      current.status === "confirmed" && (await activeRoomIds(tx, current.id)).length === 0;
    if (current.status !== "pending" && !confirmedWithoutRooms) {
      throw new DomainError(
        "INVALID_TRANSITION",
        "Le type ne se change que sur une demande en attente ou une réservation confirmée sans chambre.",
      );
    }
    const type = await lockRoomType(tx, roomTypeId);
    const patch: Partial<typeof reservations.$inferInsert> = {
      roomTypeId: type.id,
      updatedAt: new Date(),
      handledBy: actor.id,
    };
    if (confirmedWithoutRooms) {
      if (!type.isActive) {
        throw new DomainError("NO_AVAILABILITY", "Ce type de chambre n’est plus proposé.");
      }
      const availability = await loadAvailability(
        tx,
        type.id,
        current.checkIn,
        current.checkOut,
        current.id,
      );
      if (availability.freeUnits < current.roomsCount) {
        throw new DomainError(
          "NO_AVAILABILITY",
          `Plus assez de chambres libres (${availability.freeUnits} disponible(s) pour ${current.roomsCount} demandée(s)).`,
        );
      }
      patch.quotedTotalDzd ??= quoteStay(
        type.basePriceDzd,
        nightsBetween(current.checkIn, current.checkOut),
        current.roomsCount,
      );
    }
    await tx.update(reservations).set(patch).where(eq(reservations.id, current.id));
    await logEvent(tx, {
      reservationId: current.id,
      actorUserId: actor.id,
      type: "room_type_changed",
      note: type.slug,
    });
  });
}

// ---------------------------------------------------------------------------
// Moving a guest to another room
// ---------------------------------------------------------------------------

/**
 * Moves one room of a reservation to another free room of the same type from
 * `effectiveDate` on. Rules:
 *  - confirmed: effectiveDate must be the check-in date (a plain re-assignment);
 *  - checked_in: effectiveDate must be within the stay and not in the future
 *    (a mid-stay move happens today or retroactively), so the old room is
 *    never left unprotected for a night the guest still needs it.
 * The old hold is closed (its stay ends at effectiveDate, active = false), a new
 * hold [effectiveDate, check_out) opens on the new room, and the exclusion
 * constraint has the last word on conflicts. Room statuses follow for
 * in-house guests: old room → cleaning, new room → occupied.
 */
export async function moveRoom(
  reservationId: string,
  fromRoomId: string,
  toRoomId: string,
  effectiveDate: string,
  reason: string,
  actor: Actor,
  now: Date = new Date(),
): Promise<void> {
  const note = reason.trim();
  if (!note) throw new DomainError("INVALID_INPUT", "Indiquez le motif du changement de chambre.");
  if (fromRoomId === toRoomId) {
    throw new DomainError("INVALID_INPUT", "Choisissez une autre chambre.");
  }
  const db = getDb();
  await guardRoomConflict(() =>
    db.transaction(async (tx) => {
      const current = await lockReservation(tx, reservationId);
      if (current.status !== "confirmed" && current.status !== "checked_in") {
        throw new DomainError(
          "INVALID_TRANSITION",
          "Seule une réservation confirmée ou en cours peut changer de chambre.",
        );
      }
      if (!current.roomTypeId) {
        throw new DomainError("MISSING_ROOM_TYPE", "Cette réservation n’a pas de type de chambre.");
      }
      if (effectiveDate < current.checkIn || effectiveDate >= current.checkOut) {
        throw new DomainError("INVALID_INPUT", "La date doit tomber pendant le séjour.");
      }
      if (current.status === "confirmed" && effectiveDate !== current.checkIn) {
        throw new DomainError(
          "INVALID_INPUT",
          "Avant l’arrivée, le changement prend effet à la date d’arrivée.",
        );
      }
      if (current.status === "checked_in" && effectiveDate > todayInAlgiers(now)) {
        throw new DomainError("INVALID_INPUT", "La date ne peut pas être dans le futur.");
      }

      await lockRoomType(tx, current.roomTypeId);
      const [hold] = await tx
        .select()
        .from(reservationRooms)
        .where(
          and(
            eq(reservationRooms.reservationId, current.id),
            eq(reservationRooms.roomId, fromRoomId),
            eq(reservationRooms.active, true),
          ),
        );
      if (!hold) {
        throw new DomainError(
          "ROOM_CONFLICT",
          "Cette chambre n’est pas attribuée à la réservation.",
        );
      }
      const [target] = await tx.select().from(rooms).where(eq(rooms.id, toRoomId));
      if (!target || target.roomTypeId !== current.roomTypeId) {
        throw new DomainError(
          "ROOM_CONFLICT",
          "Chambre inconnue ou d’un autre type que la réservation.",
        );
      }
      const availability = await loadAvailability(
        tx,
        current.roomTypeId,
        effectiveDate,
        current.checkOut,
        current.id,
      );
      if (!availability.freeRooms.some((room) => room.id === toRoomId)) {
        throw new DomainError(
          "ROOM_CONFLICT",
          "La nouvelle chambre n’est pas libre sur ces dates.",
        );
      }

      if (effectiveDate === current.checkIn) {
        await tx
          .update(reservationRooms)
          .set({ active: false })
          .where(eq(reservationRooms.id, hold.id));
      } else {
        await tx
          .update(reservationRooms)
          .set({ active: false, stay: STAY(current.checkIn, effectiveDate) })
          .where(eq(reservationRooms.id, hold.id));
      }
      await tx.insert(reservationRooms).values({
        reservationId: current.id,
        roomId: toRoomId,
        stay: STAY(effectiveDate, current.checkOut),
      });

      if (current.status === "checked_in") {
        await setRoomsStatus(tx, [fromRoomId], "cleaning");
        await setRoomsStatus(tx, [toRoomId], "occupied");
      }
      await tx
        .update(reservations)
        .set({ updatedAt: new Date(), handledBy: actor.id })
        .where(eq(reservations.id, current.id));
      const numbers = await tx
        .select({ id: rooms.id, n: rooms.number })
        .from(rooms)
        .where(inArray(rooms.id, [fromRoomId, toRoomId]));
      const label = (id: string) => numbers.find((r) => r.id === id)?.n ?? id;
      await logEvent(tx, {
        reservationId: current.id,
        actorUserId: actor.id,
        type: "room_moved",
        note: `${label(fromRoomId)} → ${label(toRoomId)} dès le ${effectiveDate} : ${note}`,
      });
    }),
  );
}

// ---------------------------------------------------------------------------
// Reservations created by staff (phone, walk-in)
// ---------------------------------------------------------------------------

export type StaffReservationInput = Pick<
  BookingData,
  "fullName" | "phone" | "checkIn" | "checkOut" | "adults" | "children"
> & {
  /** Optional for staff: stored as "" and notify() skips the guest. */
  email?: string | undefined;
  message?: string | undefined;
  /** Required unless `status` is 'pending'. */
  roomTypeId?: string | undefined;
  roomsCount?: number;
  source: Exclude<ReservationSource, "web">;
  /** 'pending' (left to confirm later), 'confirmed' (phone) or 'checked_in' (walk-in, rooms are mandatory). */
  status: "pending" | "confirmed" | "checked_in";
  roomIds?: string[];
  autoAssign?: boolean;
  quotedTotalDzd?: number;
};

/**
 * Creates a reservation directly in 'confirmed' or 'checked_in' state. The
 * availability check, the quote, the room holds and the status changes all
 * happen in ONE transaction under the room type lock.
 */
export async function createReservationByStaff(
  input: StaffReservationInput,
  actor: Actor,
): Promise<Reservation> {
  const roomsCount = input.roomsCount ?? 1;
  if (input.checkOut <= input.checkIn) {
    throw new DomainError("INVALID_INPUT", "La date de départ doit suivre la date d’arrivée.");
  }
  if (input.status === "checked_in" && !input.roomIds?.length && !input.autoAssign) {
    throw new DomainError(
      "ROOMS_NOT_ASSIGNED",
      "Attribuez les chambres pour enregistrer l’arrivée.",
    );
  }
  if (input.status !== "pending" && !input.roomTypeId) {
    throw new DomainError("MISSING_ROOM_TYPE", "Choisissez un type de chambre.");
  }
  const db = getDb();
  const created = await guardRoomConflict(() =>
    db.transaction(async (tx) => {
      if (input.status === "pending") {
        // A pending request holds nothing: no availability check until it is confirmed.
        const reference = await nextReference(tx, "AQH");
        const [row] = await tx
          .insert(reservations)
          .values({
            reference,
            status: "pending",
            source: input.source,
            fullName: input.fullName,
            email: normalizeGuestEmail(input.email),
            phone: input.phone,
            checkIn: input.checkIn,
            checkOut: input.checkOut,
            adults: input.adults,
            children: input.children,
            roomTypeId: input.roomTypeId ?? null,
            roomsCount,
            message: input.message ?? null,
            handledBy: actor.id,
            ...newAccess("reservation", input.checkOut),
          })
          .returning();
        if (!row) throw new Error("Insert returned no row");
        await logEvent(tx, {
          reservationId: row.id,
          actorUserId: actor.id,
          type: "created",
          toStatus: "pending",
          note: `source: ${input.source}`,
        });
        return row;
      }
      const type = await lockRoomType(tx, input.roomTypeId as string);
      if (!type.isActive) {
        throw new DomainError("NO_AVAILABILITY", "Ce type de chambre n’est plus proposé.");
      }
      const availability = await loadAvailability(tx, type.id, input.checkIn, input.checkOut);
      if (availability.freeUnits < roomsCount) {
        throw new DomainError(
          "NO_AVAILABILITY",
          `Plus assez de chambres libres (${availability.freeUnits} disponible(s) pour ${roomsCount} demandée(s)).`,
        );
      }
      const reference = await nextReference(tx, "AQH");
      const [row] = await tx
        .insert(reservations)
        .values({
          reference,
          status: input.status,
          source: input.source,
          fullName: input.fullName,
          email: normalizeGuestEmail(input.email),
          phone: input.phone,
          checkIn: input.checkIn,
          checkOut: input.checkOut,
          adults: input.adults,
          children: input.children,
          roomTypeId: type.id,
          roomsCount,
          quotedTotalDzd:
            input.quotedTotalDzd ??
            quoteStay(type.basePriceDzd, nightsBetween(input.checkIn, input.checkOut), roomsCount),
          message: input.message ?? null,
          handledBy: actor.id,
          ...newAccess("reservation", input.checkOut),
        })
        .returning();
      if (!row) throw new Error("Insert returned no row");

      let toAssign = input.roomIds ?? [];
      if (!input.roomIds && input.autoAssign) {
        toAssign = availability.freeRooms
          .toSorted((a, b) => a.number.localeCompare(b.number, "fr", { numeric: true }))
          .slice(0, roomsCount)
          .map((room) => room.id);
      }
      if (toAssign.length > 0) {
        await holdRooms(
          tx,
          row,
          toAssign,
          availability.freeRooms.map((r) => r.id),
          actor.id,
        );
      }
      if (input.status === "checked_in") {
        const assigned = await activeRoomIds(tx, row.id);
        if (assigned.length !== roomsCount) {
          throw new DomainError(
            "ROOMS_NOT_ASSIGNED",
            `Attribuez ${roomsCount} chambre(s) avant l’arrivée (${assigned.length} attribuée(s)).`,
          );
        }
        await setRoomsStatus(tx, assigned, "occupied");
      }
      await logEvent(tx, {
        reservationId: row.id,
        actorUserId: actor.id,
        type: "created",
        toStatus: input.status,
        note: `source: ${input.source}`,
      });
      return row;
    }),
  );
  if (created.status === "confirmed") {
    await safeNotify({ type: "reservation.confirmed", reservation: created });
  }
  return created;
}
