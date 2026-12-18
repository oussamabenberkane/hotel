/**
 * npm run db:seed: idempotent. Seeds room types, placeholder rooms, default
 * settings and the owner account from SEED_OWNER_EMAIL / SEED_OWNER_PASSWORD.
 * Refuses to run against a non-local database or in production without those
 * two variables.
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

// One-off scripts use the direct (unpooled) connection when there is one;
// the app itself uses the pooled DATABASE_URL.
if (process.env.DATABASE_URL_UNPOOLED) process.env.DATABASE_URL = process.env.DATABASE_URL_UNPOOLED;

async function main() {
  // Imported after the env is loaded (the db client reads DATABASE_URL lazily anyway).
  const { closeDb, getDb } = await import("../lib/db/index");
  const { seedCatalog } = await import("../lib/db/seed");
  const { ensureOwner, MIN_PASSWORD_LENGTH } = await import("../lib/domain/users");

  const email = process.env.SEED_OWNER_EMAIL?.trim();
  const password = process.env.SEED_OWNER_PASSWORD;

  const databaseUrl = process.env.DATABASE_URL ?? "";
  const isLocalDatabase = /@(localhost|127\.0\.0\.1|\[::1\])(:|\/)/.test(databaseUrl);
  const isProduction =
    process.env.NODE_ENV === "production" ||
    process.env.VERCEL_ENV === "production" ||
    (databaseUrl !== "" && !isLocalDatabase);

  try {
    if (isProduction && (!email || !password)) {
      throw new Error(
        "SEED_OWNER_EMAIL and SEED_OWNER_PASSWORD are required when seeding a non-local database.",
      );
    }
    if (password !== undefined && password.length < MIN_PASSWORD_LENGTH) {
      throw new Error(`SEED_OWNER_PASSWORD must have at least ${MIN_PASSWORD_LENGTH} characters.`);
    }

    const catalog = await seedCatalog(getDb());
    console.log(
      `catalog: +${catalog.roomTypes} room types, +${catalog.rooms} rooms, +${catalog.settings} settings`,
    );

    if (email && password) {
      const owner = await ensureOwner({ name: "Propriétaire", email, password });
      console.log(owner.created ? `owner created: ${email}` : `owner already exists: ${email}`);
    } else {
      console.warn("SEED_OWNER_EMAIL / SEED_OWNER_PASSWORD not set: owner account skipped.");
    }
  } finally {
    await closeDb();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
