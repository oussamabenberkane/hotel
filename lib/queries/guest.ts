import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  reservationEvents,
  reservationRooms,
  reservations,
  roomTypes,
  rooms,
  type DayPassRequest,
  type Reservation,
} from "@/lib/db/schema";
import { getSettings } from "@/lib/domain/settings";
import { hoursFromSettings, type HotelHours } from "@/lib/hours";

/** Read models for the guest pages: only what a guest may see (no internal notes, no staff data). */

export async function loadHours(): Promise<HotelHours> {
  const s = await getSettings(getDb(), [
    "park.season",
    "park.hours",
    "hotel.check_in_time",
    "hotel.check_out_time",
  ]);
  return hoursFromSettings(s);
}

export type StayView = {
  reservation: Pick<
    Reservation,
    | "id"
    | "reference"
    | "status"
    | "fullName"
    | "checkIn"
    | "checkOut"
    | "adults"
    | "children"
    | "roomsCount"
    | "quotedTotalDzd"
  >;
  roomTypeName: string | null;
  /** Room numbers, only while the guest is checked in. */
  assignedRooms: string[];
  /** When each status was reached (ISO), from the audit trail. */
  reached: Partial<Record<string, string>>;
  notes: { id: string; text: string; at: string }[];
  hours: HotelHours;
};

export async function getStayView(r: Reservation): Promise<StayView> {
  const db = getDb();
  const [type, events, held, hours] = await Promise.all([
    r.roomTypeId
      ? db
          .select({ name: roomTypes.name })
          .from(roomTypes)
          .where(eq(roomTypes.id, r.roomTypeId))
          .then((x) => x[0]?.name ?? null)
      : Promise.resolve(null),
    db
      .select({
        id: reservationEvents.id,
        type: reservationEvents.type,
        toStatus: reservationEvents.toStatus,
        note: reservationEvents.note,
        createdAt: reservationEvents.createdAt,
      })
      .from(reservationEvents)
      .where(
        and(
          eq(reservationEvents.reservationId, r.id),
          inArray(reservationEvents.type, ["created", "status_changed", "guest_note"]),
        ),
      )
      .orderBy(asc(reservationEvents.createdAt)),
    r.status === "checked_in"
      ? db
          .select({ number: rooms.number })
          .from(reservationRooms)
          .innerJoin(rooms, eq(rooms.id, reservationRooms.roomId))
          .where(and(eq(reservationRooms.reservationId, r.id), eq(reservationRooms.active, true)))
          .orderBy(asc(rooms.number))
      : Promise.resolve([] as { number: string }[]),
    loadHours(),
  ]);

  const reached: Record<string, string> = {};
  for (const e of events) {
    if (e.type === "guest_note") continue;
    const status = e.toStatus;
    if (status && !(status in reached)) reached[status] = e.createdAt.toISOString();
  }
  return {
    reservation: {
      id: r.id,
      reference: r.reference,
      status: r.status,
      fullName: r.fullName,
      checkIn: r.checkIn,
      checkOut: r.checkOut,
      adults: r.adults,
      children: r.children,
      roomsCount: r.roomsCount,
      quotedTotalDzd: r.quotedTotalDzd,
    },
    roomTypeName: type,
    assignedRooms: held.map((h) => h.number),
    reached,
    notes: events
      .filter((e) => e.type === "guest_note" && e.note)
      .map((e) => ({ id: e.id, text: e.note as string, at: e.createdAt.toISOString() }))
      .reverse(),
    hours,
  };
}

export type TicketView = {
  dayPass: Pick<
    DayPassRequest,
    | "id"
    | "reference"
    | "status"
    | "fullName"
    | "visitDate"
    | "adults"
    | "children"
    | "estimatedTotalDzd"
  >;
  hours: HotelHours;
};

export async function getTicketView(d: DayPassRequest): Promise<TicketView> {
  return {
    dayPass: {
      id: d.id,
      reference: d.reference,
      status: d.status,
      fullName: d.fullName,
      visitDate: d.visitDate,
      adults: d.adults,
      children: d.children,
      estimatedTotalDzd: d.estimatedTotalDzd,
    },
    hours: await loadHours(),
  };
}
