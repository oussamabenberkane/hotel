import { eq } from "drizzle-orm";
import type { z } from "zod";
import { getDb } from "@/lib/db";
import { roomTypes, rooms, type Room, type RoomStatus, type RoomType } from "@/lib/db/schema";
import type {
  roomSchema,
  roomTypeSchema,
  updateRoomSchema,
  updateRoomTypeSchema,
} from "@/lib/validation/admin";
import { DomainError, pgErrorCode } from "./errors";

/** Inventory management. Callers authorize (owner for types and rooms, staff for room status). Nothing is deleted: deactivate instead. */
async function unique<T>(work: () => Promise<T>, message: string): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (pgErrorCode(error) === "23505") throw new DomainError("INVALID_INPUT", message);
    throw error;
  }
}

export async function setRoomStatus(roomId: string, status: RoomStatus): Promise<Room> {
  const [row] = await getDb()
    .update(rooms)
    .set({ status, updatedAt: new Date() })
    .where(eq(rooms.id, roomId))
    .returning();
  if (!row) throw new DomainError("NOT_FOUND", "Chambre introuvable.");
  return row;
}

export function createRoomType(input: z.input<typeof roomTypeSchema>): Promise<RoomType> {
  return unique(async () => {
    const [row] = await getDb()
      .insert(roomTypes)
      .values(input as typeof roomTypes.$inferInsert)
      .returning();
    if (!row) throw new Error("Insert returned no row");
    return row;
  }, "Ce slug existe déjà.");
}

export function updateRoomType(
  id: string,
  patch: z.input<typeof updateRoomTypeSchema>["patch"],
): Promise<RoomType> {
  return unique(async () => {
    const [row] = await getDb()
      .update(roomTypes)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(roomTypes.id, id))
      .returning();
    if (!row) throw new DomainError("NOT_FOUND", "Type de chambre introuvable.");
    return row;
  }, "Ce slug existe déjà.");
}

export function createRoom(input: z.input<typeof roomSchema>): Promise<Room> {
  return unique(async () => {
    const [row] = await getDb().insert(rooms).values(input).returning();
    if (!row) throw new Error("Insert returned no row");
    return row;
  }, "Ce numéro de chambre existe déjà.");
}

export function updateRoom(
  id: string,
  patch: z.input<typeof updateRoomSchema>["patch"],
): Promise<Room> {
  return unique(async () => {
    const [row] = await getDb()
      .update(rooms)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(rooms.id, id))
      .returning();
    if (!row) throw new DomainError("NOT_FOUND", "Chambre introuvable.");
    return row;
  }, "Ce numéro de chambre existe déjà.");
}
