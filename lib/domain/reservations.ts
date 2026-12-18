import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { nightsBetween } from "@/lib/dates";
import { getDb, type DbOrTx } from "@/lib/db";
import {
  reservationEvents,
  reservationRooms,
  reservations,
  roomTypes,
  rooms,
  type Reservation,
  type ReservationStatus,
} from "@/lib/db/schema";
import { safeNotify, type NotifyEvent } from "@/lib/notify";
import type { BookingData } from "@/lib/validation/booking";
import type { Actor } from "./actor";
import { DomainError, pgErrorCode } from "./errors";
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
  actor: Actor,
  note?: string | null,
  options: TransitionOptions = {},
): Promise<Reservation> {
  const db = getDb();
  const updated = await guardRoomConflict(() =>
    db.transaction(async (tx) => {
      const current = await lockReservation(tx, id);
      assertReservationTransition(current.status, to);

      const patch: Partial<typeof reservations.$inferInsert> = {
        status: to,
        updatedAt: new Date(),
        handledBy: actor.id,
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
            actor.id,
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
        actorUserId: actor.id,
        type: "status_changed",
        fromStatus: current.status,
        toStatus: to,
        note: note ?? null,
      });
      return row;
    }),
  );

  const eventType = NOTIFY_ON[to];
  if (eventType) {
    await safeNotify({ type: eventType, reservation: updated } as NotifyEvent);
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
  actorId: string,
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

/** Sets or changes the room type of a still-pending request (needed before it can be confirmed). */
export async function setReservationRoomType(
  reservationId: string,
  roomTypeId: string,
  actor: Actor,
): Promise<void> {
  const db = getDb();
  await db.transaction(async (tx) => {
    const current = await lockReservation(tx, reservationId);
    if (current.status !== "pending") {
      throw new DomainError(
        "INVALID_TRANSITION",
        "Le type ne se change que sur une demande en attente.",
      );
    }
    const type = await lockRoomType(tx, roomTypeId);
    await tx
      .update(reservations)
      .set({ roomTypeId: type.id, updatedAt: new Date() })
      .where(eq(reservations.id, current.id));
    await logEvent(tx, {
      reservationId: current.id,
      actorUserId: actor.id,
      type: "room_type_changed",
      note: type.slug,
    });
  });
}
