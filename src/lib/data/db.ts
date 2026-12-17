import "server-only";
import { Pool, type PoolClient } from "pg";
import type { Actor } from "@/lib/types/domain";
import { AQUA_HOTEL_SLUG } from "./aqua-hotel";

declare global { var aquaPool: Pool | undefined }

export function pool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL manquant");
  return globalThis.aquaPool ??= new Pool({ connectionString, max: 5, ssl: { rejectUnauthorized: true } });
}

/** SET LOCAL is scoped to one transaction and reset before the connection returns to the pool. */
export async function withActor<T>(actor: Actor | null, run: (db: PoolClient) => Promise<T>): Promise<T> {
  const db = await pool().connect();
  try {
    await db.query("BEGIN");
    if (actor) {
      await db.query("SELECT set_config('app.user_id', $1, true), set_config('app.hotel_id', $2, true), set_config('app.role', $3, true)", [actor.userId, actor.hotelId, actor.role]);
      const hotel = await db.query("select 1 from hotels where id = $1 and slug = $2", [actor.hotelId, AQUA_HOTEL_SLUG]);
      if (!hotel.rowCount) throw new Error("Accès refusé");
      const membership = await db.query(
        "select 1 from memberships m join users u on u.id = m.user_id where m.user_id = $1 and m.hotel_id = $2 and m.role = $3 and u.disabled_at is null",
        [actor.userId, actor.hotelId, actor.role]);
      if (!membership.rowCount) throw new Error("Accès refusé");
    }
    const result = await run(db);
    await db.query("COMMIT");
    return result;
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally { db.release(); }
}
