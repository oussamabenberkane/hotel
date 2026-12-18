/**
 * Build-time guard: fails a production build while content/site.ts still holds
 * placeholder values ("example", "00 00 00") or the public URL points at
 * localhost. Runs from `npm run build`. Skipped when NODE_ENV is explicitly
 * "development" or "test".
 *
 *   node scripts/check-site.mjs
 *
 * Needs Node >= 22.18 (native TypeScript import); content/site.ts must stay
 * free of path-alias imports.
 */
import nextEnv from "@next/env";

process.env.NODE_ENV ??= "production";
if (process.env.NODE_ENV !== "production") {
  console.log(`check-site: NODE_ENV=${process.env.NODE_ENV}, skipped.`);
  process.exit(0);
}

nextEnv.loadEnvConfig(process.cwd(), false);
const { site } = await import("../content/site.ts");

const FORBIDDEN = ["example", "00 00 00"];
const problems = [];

function walk(value, path) {
  if (typeof value === "string") {
    const lower = value.toLowerCase();
    for (const bad of FORBIDDEN) {
      if (lower.includes(bad))
        problems.push(`${path} = ${JSON.stringify(value)} (contains "${bad}")`);
    }
  } else if (Array.isArray(value)) {
    value.forEach((item, i) => walk(item, `${path}[${i}]`));
  } else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) walk(item, `${path}.${key}`);
  }
}

walk(site, "site");

if (/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(site.url)) {
  problems.push(
    `site.url = ${JSON.stringify(site.url)} (localhost): set NEXT_PUBLIC_SITE_URL, or deploy on Vercel with a production domain`,
  );
}

if (problems.length > 0) {
  console.error("\ncheck-site: content/site.ts still has placeholder values:\n");
  for (const problem of problems) console.error(`  - ${problem}`);
  console.error("\nReplace them with real hotel information (see the // VERIFY comments).\n");
  process.exit(1);
}
console.log("check-site: ok.");
