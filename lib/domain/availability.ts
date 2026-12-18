import type { RoomStatus } from "@/lib/db/schema";

/**
 * Pure availability rules. Stays are half-open ranges [checkIn, checkOut):
 * a guest leaving on day D and another arriving on day D do not overlap
 * (same-day turnover). Dates are local YYYY-MM-DD strings, compared as text.
 */
export type RoomLite = { id: string; isActive: boolean; status: RoomStatus };
/** A room held for [from, to). */
export type Hold = { roomId: string; from: string; to: string };

export function rangesOverlap(aFrom: string, aTo: string, bFrom: string, bTo: string): boolean {
  return aFrom < bTo && bFrom < aTo;
}

/** A room can be sold: active and not in maintenance. */
export function isSellable(room: RoomLite): boolean {
  return room.isActive && room.status !== "maintenance";
}

/** Sellable rooms with no overlapping hold. */
export function freeRooms<T extends RoomLite>(
  rooms: readonly T[],
  holds: readonly Hold[],
  checkIn: string,
  checkOut: string,
): T[] {
  const held = new Set(
    holds.filter((h) => rangesOverlap(h.from, h.to, checkIn, checkOut)).map((h) => h.roomId),
  );
  return rooms.filter((room) => isSellable(room) && !held.has(room.id));
}

export type AvailabilityInput<T extends RoomLite> = {
  rooms: readonly T[];
  holds: readonly Hold[];
  /**
   * Units promised to overlapping confirmed reservations that have no room
   * assigned yet (rooms_count − assigned rooms). They are not tied to a room
   * but still consume capacity, or two confirmations could take the same last room.
   */
  unassignedUnits: number;
  /** Overlapping pending requests: information only, they never block. */
  pendingOverlapping: number;
  checkIn: string;
  checkOut: string;
};

export type Availability<T extends RoomLite> = {
  freeRooms: T[];
  /** Units that can still be confirmed. */
  freeUnits: number;
  pendingOverlapping: number;
};

export function computeAvailability<T extends RoomLite>(
  input: AvailabilityInput<T>,
): Availability<T> {
  const free = freeRooms(input.rooms, input.holds, input.checkIn, input.checkOut);
  return {
    freeRooms: free,
    freeUnits: Math.max(0, free.length - Math.max(0, input.unassignedUnits)),
    pendingOverlapping: input.pendingOverlapping,
  };
}
