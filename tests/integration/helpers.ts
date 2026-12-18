import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { assertSafeTestDatabase } from "../test-guard";
import type { Actor } from "@/lib/domain/actor";

export const TEST_DATABASE_URL = process.env.DATABASE_URL_TEST;
export const hasTestDatabase = Boolean(TEST_DATABASE_URL);

if (TEST_DATABASE_URL) {
  assertSafeTestDatabase(TEST_DATABASE_URL);
  process.env.DATABASE_URL = TEST_DATABASE_URL;
  // Anything else that could point at a real database must not be reachable from tests.
  delete process.env.DATABASE_URL_UNPOOLED;
}

/** Applies the committed migrations to the test database, then empties every table. */
export async function resetDatabase() {
  const { getDb } = await import("@/lib/db");
  const db = getDb();
  await migrate(db, { migrationsFolder: "./drizzle" });
  await db.execute(sql`
    TRUNCATE reservation_events, reservation_rooms, reservations, day_pass_requests, rooms,
      room_types, reference_counters, hotel_settings, session, account, "user", rate_limit,
      verification, blocked_dates RESTART IDENTITY CASCADE`);
  return db;
}

let counter = 0;

/** A staff user (rows reference it) and the matching Actor. */
export async function makeActor(role: Actor["role"] = "owner"): Promise<Actor> {
  const { getDb } = await import("@/lib/db");
  const { user } = await import("@/lib/db/schema");
  const id = `test-${role}-${++counter}`;
  await getDb()
    .insert(user)
    .values({ id, name: id, email: `${id}@test.local`, role });
  return { id, role };
}

/** One room type with `roomCount` rooms. */
export async function makeRoomType(roomCount: number, slug = `type-${++counter}`) {
  const { getDb } = await import("@/lib/db");
  const { roomTypes, rooms } = await import("@/lib/db/schema");
  const db = getDb();
  const [type] = await db
    .insert(roomTypes)
    .values({ slug, name: slug, maxGuests: 2, basePriceDzd: 10_000 })
    .returning();
  if (!type) throw new Error("room type insert failed");
  const created = await db
    .insert(rooms)
    .values(
      Array.from({ length: roomCount }, (_, i) => ({
        roomTypeId: type.id,
        number: `${slug}-${i + 1}`,
        floor: 1,
      })),
    )
    .returning();
  return { type, rooms: created };
}

export async function makePending(
  roomTypeId: string | null,
  checkIn = "2030-07-01",
  checkOut = "2030-07-04",
  roomsCount = 1,
) {
  const { createReservation } = await import("@/lib/domain/reservations");
  const { reservation } = await createReservation({
    fullName: "Test Guest",
    email: "guest@test.local",
    phone: "0555123456",
    checkIn,
    checkOut,
    adults: 2,
    children: 0,
    message: undefined,
    roomTypeId,
    roomsCount,
  });
  return reservation;
}
