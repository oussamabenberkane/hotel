import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { todayInAlgiers } from "@/lib/dates";
import { getDb } from "@/lib/db";
import {
  dayPassRequests,
  reservations,
  roomTypes,
  rooms,
  type ReservationStatus,
  type RoomStatus,
} from "@/lib/db/schema";
import { confirmedVisitors } from "@/lib/domain/day-passes";
import { isInSeason } from "@/lib/domain/park";
import { getSettings } from "@/lib/domain/settings";

export type DashboardStay = {
  id: string;
  reference: string;
  fullName: string;
  status: ReservationStatus;
  roomTypeName: string | null;
  roomNumbers: string;
  roomsCount: number;
  adults: number;
  children: number;
  checkIn: string;
  checkOut: string;
};

export type Dashboard = {
  today: string;
  arrivals: DashboardStay[];
  departures: DashboardStay[];
  inHouse: DashboardStay[];
  pendingReservations: number;
  pendingDayPasses: number;
  roomsByStatus: Record<RoomStatus, number>;
  activeRooms: number;
  park: {
    visitors: number;
    capacity: number;
    inSeason: boolean;
    hours: { open: string; close: string };
  };
};

export async function getDashboard(today: string = todayInAlgiers()): Promise<Dashboard> {
  const db = getDb();
  const select = {
    id: reservations.id,
    reference: reservations.reference,
    fullName: reservations.fullName,
    status: reservations.status,
    roomTypeName: roomTypes.name,
    roomNumbers: sql<string>`coalesce((
      select string_agg(r.number, ', ' order by r.number)
      from reservation_rooms rr join rooms r on r.id = rr.room_id
      where rr.reservation_id = ${reservations.id} and rr.active), '')`,
    roomsCount: reservations.roomsCount,
    adults: reservations.adults,
    children: reservations.children,
    checkIn: reservations.checkIn,
    checkOut: reservations.checkOut,
  };
  const stays = (where: ReturnType<typeof and>) =>
    db
      .select(select)
      .from(reservations)
      .leftJoin(roomTypes, eq(roomTypes.id, reservations.roomTypeId))
      .where(where)
      .orderBy(asc(reservations.fullName));

  const [
    arrivals,
    departures,
    inHouse,
    [pendingRes],
    [pendingPass],
    statusRows,
    settings,
    visitors,
  ] = await Promise.all([
    stays(
      and(
        eq(reservations.checkIn, today),
        inArray(reservations.status, ["confirmed", "checked_in"]),
      ),
    ),
    stays(and(eq(reservations.checkOut, today), eq(reservations.status, "checked_in"))),
    stays(eq(reservations.status, "checked_in")),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(reservations)
      .where(eq(reservations.status, "pending")),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(dayPassRequests)
      .where(eq(dayPassRequests.status, "pending")),
    db
      .select({ status: rooms.status, n: sql<number>`count(*)::int` })
      .from(rooms)
      .where(eq(rooms.isActive, true))
      .groupBy(rooms.status),
    getSettings(db, ["park.daily_capacity", "park.season", "park.hours"]),
    confirmedVisitors(db, today),
  ]);

  const roomsByStatus: Record<RoomStatus, number> = {
    available: 0,
    occupied: 0,
    cleaning: 0,
    maintenance: 0,
  };
  for (const row of statusRows) roomsByStatus[row.status] = row.n;

  return {
    today,
    arrivals,
    departures,
    inHouse,
    pendingReservations: pendingRes?.n ?? 0,
    pendingDayPasses: pendingPass?.n ?? 0,
    roomsByStatus,
    activeRooms: Object.values(roomsByStatus).reduce((a, b) => a + b, 0),
    park: {
      visitors,
      capacity: settings["park.daily_capacity"],
      inSeason: isInSeason(today, settings["park.season"]),
      hours: settings["park.hours"],
    },
  };
}
