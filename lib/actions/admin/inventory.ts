"use server";

import { revalidateTag } from "next/cache";
import { requirePermission } from "@/lib/authz";
import {
  createRoom,
  createRoomType,
  setRoomStatus,
  updateRoom,
  updateRoomType,
} from "@/lib/domain/inventory-admin";
import { CATALOG_TAG } from "@/lib/data/tags";
import {
  roomSchema,
  roomTypeSchema,
  setRoomStatusSchema,
  updateRoomSchema,
  updateRoomTypeSchema,
} from "@/lib/validation/admin";
import { runAction } from "./result";

/** Receptionists may change a room's status; everything else here is owner-only. */
export async function setRoomStatusAction(input: unknown) {
  return runAction(async () => {
    await requirePermission("rooms.status");
    const { roomId, status } = setRoomStatusSchema.parse(input);
    const row = await setRoomStatus(roomId, status);
    return { id: row.id, status: row.status };
  });
}

export async function createRoomTypeAction(input: unknown) {
  return runAction(async () => {
    await requirePermission("roomTypes.edit");
    const row = await createRoomType(roomTypeSchema.parse(input));
    revalidateTag(CATALOG_TAG, { expire: 0 });
    return { id: row.id };
  });
}

export async function updateRoomTypeAction(input: unknown) {
  return runAction(async () => {
    const actor = await requirePermission("roomTypes.edit");
    const { id, patch } = updateRoomTypeSchema.parse(input);
    // Changing the price is a pricing change: owner-only like the rest (same permission today).
    if (patch.basePriceDzd !== undefined) await requirePermission("prices.edit");
    const row = await updateRoomType(id, patch, actor);
    revalidateTag(CATALOG_TAG, { expire: 0 });
    return { id: row.id };
  });
}

export async function createRoomAction(input: unknown) {
  return runAction(async () => {
    await requirePermission("rooms.edit");
    const row = await createRoom(roomSchema.parse(input));
    revalidateTag(CATALOG_TAG, { expire: 0 });
    return { id: row.id };
  });
}

export async function updateRoomAction(input: unknown) {
  return runAction(async () => {
    await requirePermission("rooms.edit");
    const { id, patch } = updateRoomSchema.parse(input);
    const row = await updateRoom(id, patch);
    revalidateTag(CATALOG_TAG, { expire: 0 });
    return { id: row.id };
  });
}
