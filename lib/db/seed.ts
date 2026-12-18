import { rooms as roomContent } from "@/content/rooms";
import type { Db } from "@/lib/db";
import { hotelSettings, roomTypes, rooms } from "@/lib/db/schema";
import { SETTING_KEYS, settingDefaults } from "@/lib/domain/settings";

/**
 * Placeholder inventory: which rooms exist per type, by floor.
 * VERIFY: every number and floor below is invented; the owner replaces them.
 */
const PLACEHOLDER_ROOMS: Record<string, { floor: number; numbers: string[] }[]> = {
  classique: [{ floor: 1, numbers: ["101", "102", "103", "104", "105", "106"] }], // VERIFY
  "vue-mer": [{ floor: 2, numbers: ["201", "202", "203", "204", "205"] }], // VERIFY
  familiale: [{ floor: 3, numbers: ["301", "302", "303", "304"] }], // VERIFY
  suite: [{ floor: 3, numbers: ["305", "306"] }], // VERIFY
};

/**
 * Idempotent: inserts what is missing and never overwrites existing rows, so
 * re-running it cannot undo edits an owner made later.
 */
export async function seedCatalog(db: Db) {
  const insertedTypes = await db
    .insert(roomTypes)
    .values(
      roomContent.map((room, index) => ({
        slug: room.slug,
        name: room.name,
        description: room.description,
        maxGuests: room.capacity,
        basePriceDzd: room.fromPrice,
        amenities: room.features,
        sortOrder: index + 1,
      })),
    )
    .onConflictDoNothing({ target: roomTypes.slug })
    .returning({ id: roomTypes.id });

  const types = await db.select({ id: roomTypes.id, slug: roomTypes.slug }).from(roomTypes);
  const idBySlug = new Map(types.map((type) => [type.slug, type.id]));
  const roomValues = Object.entries(PLACEHOLDER_ROOMS).flatMap(([slug, floors]) => {
    const roomTypeId = idBySlug.get(slug);
    if (!roomTypeId) return [];
    return floors.flatMap(({ floor, numbers }) =>
      numbers.map((number) => ({ roomTypeId, number, floor })),
    );
  });
  const insertedRooms = await db
    .insert(rooms)
    .values(roomValues)
    .onConflictDoNothing({ target: rooms.number })
    .returning({ id: rooms.id });

  const insertedSettings = await db
    .insert(hotelSettings)
    .values(SETTING_KEYS.map((key) => ({ key, value: settingDefaults[key] })))
    .onConflictDoNothing({ target: hotelSettings.key })
    .returning({ key: hotelSettings.key });

  return {
    roomTypes: insertedTypes.length,
    rooms: insertedRooms.length,
    settings: insertedSettings.length,
  };
}
