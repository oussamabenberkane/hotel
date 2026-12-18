/**
 * Loads the demo hotel (scripts/demo-data.ts) into the database of a PRODUCTION build, once, on request.
 *
 *  - Does NOTHING unless DEMO_SEED_ON_DEPLOY=1 is set on the Production environment in Vercel.
 *    Set it, redeploy, then remove it: leaving it on re-seeds on every deploy.
 *  - Production builds only (VERCEL_ENV=production). Uses DATABASE_URL_UNPOOLED.
 *  - demo-data.ts itself refuses to wipe a database that holds anything but demo data.
 *  - Never fails the build: a problem is printed and the deploy goes on.
 */
import { spawnSync } from "node:child_process";

if (process.env.DEMO_SEED_ON_DEPLOY !== "1") {
  console.log("seed-demo-on-deploy: DEMO_SEED_ON_DEPLOY is not 1, skipped.");
  process.exit(0);
}
if (process.env.VERCEL_ENV !== "production") {
  console.log(`seed-demo-on-deploy: VERCEL_ENV=${process.env.VERCEL_ENV ?? "(unset)"}, skipped.`);
  process.exit(0);
}
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
let host = "";
try {
  host = new URL(url ?? "").hostname;
} catch {
  /* handled below */
}
if (!host) {
  console.error("seed-demo-on-deploy: no usable database URL, skipped.");
  process.exit(0);
}

console.log("seed-demo-on-deploy: seeding the demo hotel (DEMO_SEED_ON_DEPLOY=1)...");
const result = spawnSync("npx", ["tsx", "scripts/demo-data.ts"], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, DEMO_ALLOW_REMOTE: host },
});
console.log(
  result.status === 0
    ? "seed-demo-on-deploy: done."
    : `seed-demo-on-deploy: the seed stopped (exit ${result.status}); see above. The deploy continues.`,
);
process.exit(0);
