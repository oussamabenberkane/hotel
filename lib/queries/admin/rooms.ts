import { and, asc, eq, sql } from "drizzle-orm";
import { todayInAlgiers } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { reservationRooms, reservations, roomTypes, rooms, type RoomStatus } from "@/lib/db/schema";

export type BoardRoom = {
  id: string;
  number: string;
  floor: number;
  status: RoomStatus;
  isActive: boolean;
  roomTypeId: string;
  roomTypeName: string;
  /** The checked-in guest staying in the room today, if any. */
  guest: { reservationId: string; fullName: string; checkOut: string } | null;
};

export type RoomBoard = { floors: { floor: number; rooms: BoardRoom[] }[]; total: number };

/** Active rooms grouped by floor, with today's in-house guest on occupied rooms. */
export async function getRoomBoard(today: string = todayInAlgiers()): Promise<RoomBoard> {
  const rows = await getDb()
    .select({
      id: rooms.id,
      number: rooms.number,
      floor: rooms.floor,
      status: rooms.status,
      isActive: rooms.isActive,
      roomTypeId: rooms.roomTypeId,
      roomTypeName: roomTypes.name,
      reservationId: reservations.id,
      fullName: reservations.fullName,
      checkOut: reservations.checkOut,
    })
    .from(rooms)
    .innerJoin(roomTypes, eq(roomTypes.id, rooms.roomTypeId))
    .leftJoin(
      reservationRooms,
      and(
        eq(reservationRooms.roomId, rooms.id),
        eq(reservationRooms.active, true),
        sql`${reservationRooms.stay} @> ${today}::date`,
      ),
    )
    .leftJoin(
      reservations,
      and(
        eq(reservations.id, reservationRooms.reservationId),
        eq(reservations.status, "checked_in"),
      ),
    )
    .where(eq(rooms.isActive, true))
    .orderBy(asc(rooms.floor), asc(rooms.number));

  const byFloor = new Map<number, BoardRoom[]>();
  for (const r of rows) {
    const list = byFloor.get(r.floor) ?? [];
    list.push({
      id: r.id,
      number: r.number,
      floor: r.floor,
      status: r.status,
      isActive: r.isActive,
      roomTypeId: r.roomTypeId,
      roomTypeName: r.roomTypeName,
      guest: r.reservationId
        ? { reservationId: r.reservationId, fullName: r.fullName ?? "", checkOut: r.checkOut ?? "" }
        : null,
    });
    byFloor.set(r.floor, list);
  }
  const floors = [...byFloor.entries()]
    .toSorted(([a], [b]) => a - b)
    .map(([floor, list]) => ({
      floor,
      rooms: list.toSorted((a, b) => a.number.localeCompare(b.number, "fr", { numeric: true })),
    }));
  return { floors, total: rows.length };
}

export type InventoryRoomType = {
  id: string;
  slug: string;
  name: string;
  description: string;
  maxGuests: number;
  basePriceDzd: number;
  isActive: boolean;
  rooms: { id: string; number: string; floor: number; isActive: boolean; status: RoomStatus }[];
};

/** Every room type with its rooms, active or not (owner inventory screen). */
export async function getInventory(): Promise<InventoryRoomType[]> {
  const db = getDb();
  const [types, allRooms] = await Promise.all([
    db.select().from(roomTypes).orderBy(asc(roomTypes.sortOrder), asc(roomTypes.name)),
    db.select().from(rooms).orderBy(asc(rooms.floor), asc(rooms.number)),
  ]);
  return types.map((t) => ({
    id: t.id,
    slug: t.slug,
    name: t.name,
    description: t.description,
    maxGuests: t.maxGuests,
    basePriceDzd: t.basePriceDzd,
    isActive: t.isActive,
    rooms: allRooms
      .filter((r) => r.roomTypeId === t.id)
      .toSorted((a, b) => a.number.localeCompare(b.number, "fr", { numeric: true }))
      .map((r) => ({
        id: r.id,
        number: r.number,
        floor: r.floor,
        isActive: r.isActive,
        status: r.status,
      })),
  }));
}
