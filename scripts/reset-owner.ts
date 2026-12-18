/**
 * npm run owner:reset -- <email>
 * Recovery for a locked-out owner: sets a generated temporary password, prints it ONCE,
 * forces a change at the next sign-in and signs the owner out everywhere.
 * Works against whichever DATABASE_URL_UNPOOLED (else DATABASE_URL) is set in the environment.
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
if (process.env.DATABASE_URL_UNPOOLED) process.env.DATABASE_URL = process.env.DATABASE_URL_UNPOOLED;
process.env.BETTER_AUTH_SECRET ??= "owner-reset-script-no-session-signing";

async function main() {
  const email = process.argv[2]?.trim();
  if (!email) throw new Error("Usage: npm run owner:reset -- <email>");
  const { closeDb } = await import("../lib/db/index");
  const { resetOwnerPassword } = await import("../lib/domain/users");
  try {
    const { password } = await resetOwnerPassword(email);
    console.log(`Temporary password for ${email} (shown once, change required at next login):`);
    console.log(password);
  } finally {
    await closeDb();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
