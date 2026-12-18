import { eq, sql } from "drizzle-orm";
import type { DbOrTx } from "@/lib/db";
import { rooms } from "@/lib/db/schema";
import { computeAvailability, type Availability, type Hold } from "./availability";

export type RoomRow = typeof rooms.$inferSelect;

/**
 * DB-backed availability of a room type over [checkIn, checkOut).
 * `excludeReservationId` leaves one reservation out (re-checking a reservation against itself).
 * For a trustworthy answer when confirming, call it inside a transaction that
 * holds the room type row lock (see transitionReservation).
 */
export async function loadAvailability(
  db: DbOrTx,
  roomTypeId: string,
  checkIn: string,
  checkOut: string,
  excludeReservationId?: string,
): Promise<Availability<RoomRow>> {
  const typeRooms = await db.select().from(rooms).where(eq(rooms.roomTypeId, roomTypeId));

  const holdRows = await db.execute<{ room_id: string; from: string; to: string }>(sql`
    SELECT rr.room_id, lower(rr.stay)::text AS "from", upper(rr.stay)::text AS "to"
    FROM reservation_rooms rr
    JOIN rooms r ON r.id = rr.room_id
    WHERE rr.active AND r.room_type_id = ${roomTypeId}
      AND rr.stay && daterange(${checkIn}::date, ${checkOut}::date, '[)')
      ${excludeReservationId ? sql`AND rr.reservation_id <> ${excludeReservationId}` : sql``}`);
  const holds: Hold[] = holdRows.rows.map((row) => ({
    roomId: row.room_id,
    from: row.from,
    to: row.to,
  }));

  const excluded = excludeReservationId ? sql`AND r.id <> ${excludeReservationId}` : sql``;
  const unassigned = await db.execute<{ units: string }>(sql`
    SELECT coalesce(sum(greatest(r.rooms_count - (
      SELECT count(*) FROM reservation_rooms rr WHERE rr.reservation_id = r.id AND rr.active
    ), 0)), 0) AS units
    FROM reservations r
    WHERE r.room_type_id = ${roomTypeId} AND r.status IN ('confirmed', 'checked_in')
      AND r.check_in < ${checkOut}::date AND r.check_out > ${checkIn}::date ${excluded}`);

  const pending = await db.execute<{ n: string }>(sql`
    SELECT count(*) AS n FROM reservations r
    WHERE r.room_type_id = ${roomTypeId} AND r.status = 'pending'
      AND r.check_in < ${checkOut}::date AND r.check_out > ${checkIn}::date ${excluded}`);

  return computeAvailability({
    rooms: typeRooms,
    holds,
    unassignedUnits: Number(unassigned.rows[0]?.units ?? 0),
    pendingOverlapping: Number(pending.rows[0]?.n ?? 0),
    checkIn,
    checkOut,
  });
}
