import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

/**
 * Lazily creates the Drizzle client so the app (and `next build`) works
 * without DATABASE_URL; only code paths that actually hit the DB need it.
 */
let client: ReturnType<typeof createClient> | undefined;

function createClient(url: string) {
  return drizzle(neon(url), { schema });
}

export function getDb() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set. See .env.example.");
  }
  client ??= createClient(url);
  return client;
}

export { schema };
