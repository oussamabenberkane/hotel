import { unstable_cache } from "next/cache";
import { asc, eq } from "drizzle-orm";
import { rooms as fallbackRooms, type Room } from "@/content/rooms";
import { getDb } from "@/lib/db";
import { roomTypes } from "@/lib/db/schema";
import type { ParkSeason } from "@/lib/domain/park";
import type { DayPassPrices } from "@/lib/domain/pricing";
import { getSettings, settingDefaults } from "@/lib/domain/settings";
import { hoursFromSettings, type HotelHours } from "@/lib/hours";
import { CATALOG_TAG } from "./tags";

export type Catalog = {
  rooms: Room[];
  dayPassPrices: DayPassPrices;
  parkSeason: ParkSeason;
  /** Check-in/out, park hours and season, from hotel_settings. */
  hours: HotelHours;
  /** True when the database could not be read and the built-in content is shown instead. */
  degraded: boolean;
};

const DB_TIMEOUT_MS = 4000;
const HOURS_KEYS = [
  "daypass.prices",
  "park.season",
  "park.hours",
  "hotel.check_in_time",
  "hotel.check_out_time",
] as const;
const imageBySlug = new Map(fallbackRooms.map((room) => [room.slug, room.image]));

async function queryCatalog(): Promise<Omit<Catalog, "degraded">> {
  const db = getDb();
  const [types, settings] = await Promise.all([
    db
      .select()
      .from(roomTypes)
      .where(eq(roomTypes.isActive, true))
      .orderBy(asc(roomTypes.sortOrder), asc(roomTypes.name)),
    getSettings(db, HOURS_KEYS),
  ]);
  if (types.length === 0) throw new Error("room_types is empty (run npm run db:seed)");
  return {
    rooms: types.map((type) => ({
      slug: type.slug,
      name: type.name,
      description: type.description,
      capacity: type.maxGuests,
      fromPrice: type.basePriceDzd,
      features: type.amenities,
      image: imageBySlug.get(type.slug),
      imageLabel: type.name,
    })),
    dayPassPrices: settings["daypass.prices"],
    parkSeason: settings["park.season"],
    hours: hoursFromSettings(settings),
  };
}

// Revalidated every 5 minutes and by tag when an owner changes rooms, prices or any setting
// (hours included: updateSettingAction revalidates CATALOG_TAG for every key).
const cachedCatalog = unstable_cache(queryCatalog, ["catalog"], {
  revalidate: 300,
  tags: [CATALOG_TAG],
});

/** Room types and day-pass prices from the database. Never throws: falls back to /content. */
export async function getCatalog(): Promise<Catalog> {
  try {
    const data = await Promise.race([
      cachedCatalog(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("catalog timeout")), DB_TIMEOUT_MS),
      ),
    ]);
    return { ...data, degraded: false };
  } catch (error) {
    console.error("getCatalog failed, using built-in content", error);
    return {
      rooms: fallbackRooms,
      dayPassPrices: { ...settingDefaults["daypass.prices"] },
      parkSeason: { ...settingDefaults["park.season"] },
      hours: hoursFromSettings(settingDefaults),
      degraded: true,
    };
  }
}
