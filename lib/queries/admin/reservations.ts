import { and, asc, desc, eq, gte, ilike, inArray, lte, or, sql, type SQL } from "drizzle-orm";
import { todayInAlgiers } from "@/lib/dates";
import { getDb } from "@/lib/db";
import {
  reservationEvents,
  reservationRooms,
  reservations,
  roomTypes,
  rooms,
  user,
  type Reservation,
  type ReservationSource,
  type ReservationStatus,
  type RoomType,
} from "@/lib/db/schema";
import { loadAvailability } from "@/lib/domain/inventory-availability";
import { RESERVATION_TRANSITIONS } from "@/lib/domain/state-machine";

export const RESERVATIONS_PAGE_SIZE = 20;

export type ReservationSort = "created" | "arrival" | "name" | "status";

export type ReservationFilters = {
  status?: ReservationStatus[];
  /** Arrival date range, both ends included. */
  from?: string;
  to?: string;
  source?: ReservationSource;
  roomTypeId?: string;
  q?: string;
  sort: ReservationSort;
  dir: "asc" | "desc";
  page: number;
};

export type ReservationListRow = {
  id: string;
  reference: string;
  status: ReservationStatus;
  source: ReservationSource;
  fullName: string;
  phone: string;
  email: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  roomsCount: number;
  roomTypeName: string | null;
  roomNumbers: string;
  quotedTotalDzd: number | null;
  createdAt: Date;
  /** Guest messages written after staff last opened the reservation. */
  unreadNotes: number;
};

/** Escapes % and _ so user input is matched literally by ILIKE. */
function like(value: string): string {
  return `%${value.replace(/[\\%_]/g, "\\$&")}%`;
}

export function reservationWhere(f: ReservationFilters): SQL | undefined {
  const conditions: (SQL | undefined)[] = [
    f.status?.length ? inArray(reservations.status, f.status) : undefined,
    f.from ? gte(reservations.checkIn, f.from) : undefined,
    f.to ? lte(reservations.checkIn, f.to) : undefined,
    f.source ? eq(reservations.source, f.source) : undefined,
    f.roomTypeId ? eq(reservations.roomTypeId, f.roomTypeId) : undefined,
  ];
  const q = f.q?.trim();
  if (q) {
    const digits = q.replace(/\D/g, "");
    conditions.push(
      or(
        ilike(reservations.reference, like(q)),
        ilike(reservations.fullName, like(q)),
        ilike(reservations.email, like(q)),
        ilike(reservations.phone, like(q)),
        // "0555 12 34 56" typed with or without spaces finds the same phone.
        digits.length >= 4
          ? sql`regexp_replace(${reservations.phone}, '\\D', '', 'g') like ${`%${digits}%`}`
          : undefined,
      ),
    );
  }
  return and(...conditions);
}

function orderBy(f: ReservationFilters): SQL[] {
  const dir = f.dir === "asc" ? asc : desc;
  switch (f.sort) {
    case "arrival":
      return [dir(reservations.checkIn), desc(reservations.createdAt)];
    case "name":
      return [dir(reservations.fullName), desc(reservations.createdAt)];
    case "status":
      return [dir(reservations.status), desc(reservations.createdAt)];
    default:
      return [dir(reservations.createdAt)];
  }
}

export async function listReservations(
  f: ReservationFilters,
): Promise<{ rows: ReservationListRow[]; total: number }> {
  const db = getDb();
  const where = reservationWhere(f);
  const [rows, [count]] = await Promise.all([
    db
      .select({
        id: reservations.id,
        reference: reservations.reference,
        status: reservations.status,
        source: reservations.source,
        fullName: reservations.fullName,
        phone: reservations.phone,
        email: reservations.email,
        checkIn: reservations.checkIn,
        checkOut: reservations.checkOut,
        adults: reservations.adults,
        children: reservations.children,
        roomsCount: reservations.roomsCount,
        roomTypeName: roomTypes.name,
        roomNumbers: sql<string>`coalesce((
          select string_agg(r.number, ', ' order by r.number)
          from reservation_rooms rr join rooms r on r.id = rr.room_id
          where rr.reservation_id = ${reservations.id} and rr.active), '')`,
        quotedTotalDzd: reservations.quotedTotalDzd,
        createdAt: reservations.createdAt,
        unreadNotes: sql<number>`(
          select count(*)::int from reservation_events e
          where e.reservation_id = ${reservations.id} and e.type = 'guest_note'
            and e.created_at > coalesce(${reservations.guestNotesSeenAt}, '-infinity'::timestamptz))`,
      })
      .from(reservations)
      .leftJoin(roomTypes, eq(roomTypes.id, reservations.roomTypeId))
      .where(where)
      .orderBy(...orderBy(f))
      .limit(RESERVATIONS_PAGE_SIZE)
      .offset((Math.max(1, f.page) - 1) * RESERVATIONS_PAGE_SIZE),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(reservations)
      .where(where),
  ]);
  return { rows, total: count?.n ?? 0 };
}

export type DetailRoom = {
  roomId: string;
  number: string;
  floor: number;
  status: string;
  from: string;
  to: string;
  active: boolean;
};
export type DetailEvent = {
  id: string;
  type: string;
  fromStatus: string | null;
  toStatus: string | null;
  note: string | null;
  createdAt: Date;
  actorName: string | null;
};
export type FreeRoom = { id: string; number: string; floor: number };
export type TypeAvailability = {
  freeUnits: number;
  pendingOverlapping: number;
  freeRooms: FreeRoom[];
};

export type ReservationDetail = {
  reservation: Reservation;
  roomType: RoomType | null;
  handledByName: string | null;
  /** Rooms currently held (active). */
  rooms: DetailRoom[];
  /** Earlier holds of this reservation (after a room move). */
  pastRooms: DetailRoom[];
  events: DetailEvent[];
  /** Messages the guest wrote from their link, newest first; `unread` = written after staff last looked. */
  guestNotes: { id: string; note: string; createdAt: Date; unread: boolean }[];
  /** Status changes the state machine allows from the current status. */
  allowedTransitions: readonly ReservationStatus[];
  /** Active room types, to choose or change the type. */
  roomTypes: Pick<RoomType, "id" | "name" | "maxGuests" | "basePriceDzd">[];
  /** Availability of each active room type over the reservation's dates (itself excluded), by type id. */
  availability: Record<string, TypeAvailability>;
  /** Free rooms of the same type a guest could be moved to, and from which date. */
  move: { effectiveDate: string; candidates: FreeRoom[] } | null;
  today: string;
};

export async function getReservationDetail(id: string): Promise<ReservationDetail | null> {
  const db = getDb();
  const [reservation] = await db.select().from(reservations).where(eq(reservations.id, id));
  if (!reservation) return null;
  const today = todayInAlgiers();

  const [roomType, holds, events, types, handler] = await Promise.all([
    reservation.roomTypeId
      ? db
          .select()
          .from(roomTypes)
          .where(eq(roomTypes.id, reservation.roomTypeId))
          .then((r) => r[0] ?? null)
      : Promise.resolve(null),
    db
      .select({
        roomId: rooms.id,
        number: rooms.number,
        floor: rooms.floor,
        status: rooms.status,
        stay: sql<string>`lower(${reservationRooms.stay})::text || '|' || upper(${reservationRooms.stay})::text`,
        active: reservationRooms.active,
      })
      .from(reservationRooms)
      .innerJoin(rooms, eq(rooms.id, reservationRooms.roomId))
      .where(eq(reservationRooms.reservationId, id))
      .orderBy(asc(rooms.number)),
    db
      .select({
        id: reservationEvents.id,
        type: reservationEvents.type,
        fromStatus: reservationEvents.fromStatus,
        toStatus: reservationEvents.toStatus,
        note: reservationEvents.note,
        createdAt: reservationEvents.createdAt,
        actorName: user.name,
      })
      .from(reservationEvents)
      .leftJoin(user, eq(user.id, reservationEvents.actorUserId))
      .where(eq(reservationEvents.reservationId, id))
      .orderBy(desc(reservationEvents.createdAt)),
    db
      .select({
        id: roomTypes.id,
        name: roomTypes.name,
        maxGuests: roomTypes.maxGuests,
        basePriceDzd: roomTypes.basePriceDzd,
      })
      .from(roomTypes)
      .where(eq(roomTypes.isActive, true))
      .orderBy(asc(roomTypes.sortOrder), asc(roomTypes.name)),
    reservation.handledBy
      ? db
          .select({ name: user.name })
          .from(user)
          .where(eq(user.id, reservation.handledBy))
          .then((r) => r[0]?.name ?? null)
      : Promise.resolve(null),
  ]);

  const mapped: DetailRoom[] = holds.map((h) => {
    const [from = "", to = ""] = h.stay.split("|");
    return { ...h, from, to };
  });

  const toFree = (r: { id: string; number: string; floor: number }): FreeRoom => ({
    id: r.id,
    number: r.number,
    floor: r.floor,
  });
  const sortRooms = (list: FreeRoom[]) =>
    list.toSorted((a, b) => a.number.localeCompare(b.number, "fr", { numeric: true }));

  const availability: Record<string, TypeAvailability> = {};
  if (["pending", "confirmed", "checked_in"].includes(reservation.status)) {
    const ids = new Set(types.map((t) => t.id));
    if (reservation.roomTypeId) ids.add(reservation.roomTypeId);
    await Promise.all(
      [...ids].map(async (typeId) => {
        const a = await loadAvailability(
          db,
          typeId,
          reservation.checkIn,
          reservation.checkOut,
          reservation.id,
        );
        availability[typeId] = {
          freeUnits: a.freeUnits,
          pendingOverlapping: a.pendingOverlapping,
          freeRooms: sortRooms(a.freeRooms.map(toFree)),
        };
      }),
    );
  }

  let move: ReservationDetail["move"] = null;
  if (
    reservation.roomTypeId &&
    (reservation.status === "confirmed" || reservation.status === "checked_in")
  ) {
    const effectiveDate =
      reservation.status === "checked_in" && today > reservation.checkIn
        ? today
        : reservation.checkIn;
    if (effectiveDate < reservation.checkOut) {
      const m = await loadAvailability(
        db,
        reservation.roomTypeId,
        effectiveDate,
        reservation.checkOut,
        reservation.id,
      );
      // The reservation is left out of the availability, so its own rooms look free: drop them.
      const held = new Set(mapped.filter((r) => r.active).map((r) => r.roomId));
      move = {
        effectiveDate,
        candidates: sortRooms(m.freeRooms.filter((r) => !held.has(r.id)).map(toFree)),
      };
    }
  }

  return {
    reservation,
    roomType,
    handledByName: handler,
    rooms: mapped.filter((r) => r.active),
    pastRooms: mapped.filter((r) => !r.active),
    events,
    guestNotes: events
      .filter((e) => e.type === "guest_note" && e.note)
      .map((e) => ({
        id: e.id,
        note: e.note as string,
        createdAt: e.createdAt,
        unread: !reservation.guestNotesSeenAt || e.createdAt > reservation.guestNotesSeenAt,
      })),
    allowedTransitions: RESERVATION_TRANSITIONS[reservation.status],
    roomTypes: types,
    availability,
    move,
    today,
  };
}
