import "server-only";
import { createHash, randomBytes, scrypt as callbackScrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { pool } from "@/lib/data/db";
import type { PoolClient } from "pg";
import type { Actor, Role } from "@/lib/types/domain";
import { AQUA_HOTEL_SLUG } from "@/lib/data/aqua-hotel";

const scrypt = promisify(callbackScrypt);
const cookieName = "aqua_session";
const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function hashPassword(password: string): Promise<string> {
  if (password.length < 12 || password.length > 1024) throw new Error("Mot de passe invalide");
  const salt = randomBytes(16).toString("hex");
  const key = await scrypt(password, salt, 64) as Buffer;
  return `scrypt:${salt}:${key.toString("hex")}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algorithm, salt, hex] = stored.split(":");
  if (algorithm !== "scrypt" || !salt || !hex || password.length > 1024) return false;
  const expected = Buffer.from(hex, "hex");
  if (expected.length !== 64) return false;
  const actual = await scrypt(password, salt, 64) as Buffer;
  return timingSafeEqual(actual, expected);
}

/** Provision users and memberships through an operator workflow; public self-signup is disabled. */
export async function signIn(email: string, password: string): Promise<boolean> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || normalizedEmail.length > 254 || !password || password.length > 1024) return false;
  const db = await pool().connect();
  let token: string | null = null;
  try {
    await db.query("begin");
    await db.query("select pg_advisory_xact_lock(hashtext($1))", [normalizedEmail]);
    const attempts = await db.query<{ count: string }>("select count(*)::text as count from auth_login_attempts where email = $1 and created_at > now() - interval '15 minutes'", [normalizedEmail]);
    if (Number(attempts.rows[0].count) >= 5) { await db.query("commit"); return false; }
    const row = await db.query<{ id: string; password_hash: string }>("select id, password_hash from users where email = $1 and disabled_at is null", [normalizedEmail]);
    if (!row.rows[0] || !await verifyPassword(password, row.rows[0].password_hash)) {
      await db.query("insert into auth_login_attempts(email) values ($1)", [normalizedEmail]);
      await db.query("commit");
      return false;
    }
    token = randomBytes(32).toString("base64url");
    await db.query("insert into sessions(user_id, token_hash, expires_at) values ($1,$2, now() + interval '7 days')", [row.rows[0].id, tokenHash(token)]);
    await db.query("delete from auth_login_attempts where email = $1", [normalizedEmail]);
    await db.query("commit");
  } catch (error) {
    await db.query("rollback");
    throw error;
  } finally { db.release(); }
  if (!token) return false;
  (await cookies()).set(cookieName, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 604800 });
  return true;
}

export async function signOut(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token) await pool().query("update sessions set revoked_at = now() where token_hash = $1", [tokenHash(token)]);
  jar.delete(cookieName);
}

export async function currentActor(hotelId: string): Promise<Actor | null> {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;
  return withSessionUser(token, async (db, userId) => {
    await db.query("select set_config('app.hotel_id', $1, true)", [hotelId]);
    const result = await db.query<{ hotel_id: string; role: Role }>(
      "select m.hotel_id, m.role from memberships m join hotels h on h.id = m.hotel_id where m.user_id = $1 and m.hotel_id = $2 and h.slug = $3", [userId, hotelId, AQUA_HOTEL_SLUG]);
    const row = result.rows[0];
    return row ? { userId, hotelId: row.hotel_id, role: row.role } : null;
  });
}

/** Resolve hotel choices from the authenticated session; never from a browser role claim. */
export async function currentClientMemberships(): Promise<{ hotelId: string; hotelName: string }[]> {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return [];
  return await withSessionUser(token, async (db, userId) => {
    const memberships = await db.query<{ hotel_id: string }>(
      "select m.hotel_id from memberships m join hotels h on h.id = m.hotel_id where m.user_id = $1 and m.role = 'client' and h.slug = $2", [userId, AQUA_HOTEL_SLUG]);
    const hotels: { hotelId: string; hotelName: string }[] = [];
    await db.query("select set_config('app.role', 'client', true)");
    for (const membership of memberships.rows) {
      await db.query("select set_config('app.hotel_id', $1, true)", [membership.hotel_id]);
      const hotel = await db.query<{ name: string }>("select name from hotels where id = $1", [membership.hotel_id]);
      if (hotel.rows[0]) hotels.push({ hotelId: membership.hotel_id, hotelName: hotel.rows[0].name });
    }
    return hotels.sort((a, b) => a.hotelName.localeCompare(b.hotelName, "fr"));
  }) ?? [];
}

export async function currentWorkMemberships(): Promise<{ hotelId: string; hotelName: string; role: "staff" | "admin" }[]> {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return [];
  return await withSessionUser(token, async (db, userId) => {
    const result = await db.query<{ hotel_id: string; role: "staff" | "admin" }>(
      "select m.hotel_id, m.role from memberships m join hotels h on h.id = m.hotel_id where m.user_id = $1 and m.role in ('staff','admin') and h.slug = $2", [userId, AQUA_HOTEL_SLUG]);
    const hotels: { hotelId: string; hotelName: string; role: "staff" | "admin" }[] = [];
    for (const membership of result.rows) {
      await db.query("select set_config('app.hotel_id', $1, true), set_config('app.role', $2, true)", [membership.hotel_id, membership.role]);
      const hotel = await db.query<{ name: string }>("select name from hotels where id = $1", [membership.hotel_id]);
      if (hotel.rows[0]) hotels.push({ hotelId: membership.hotel_id, hotelName: hotel.rows[0].name, role: membership.role });
    }
    return hotels.sort((a, b) => a.hotelName.localeCompare(b.hotelName, "fr"));
  }) ?? [];
}

async function withSessionUser<T>(token: string, run: (db: PoolClient, userId: string) => Promise<T>): Promise<T | null> {
  const db = await pool().connect();
  try {
    await db.query("begin");
    const session = await db.query<{ user_id: string }>(`select s.user_id from sessions s join users u on u.id = s.user_id
      where s.token_hash = $1 and s.expires_at > now() and s.revoked_at is null and u.disabled_at is null`, [tokenHash(token)]);
    if (!session.rows[0]) { await db.query("commit"); return null; }
    const userId = session.rows[0].user_id;
    await db.query("select set_config('app.user_id', $1, true)", [userId]);
    const result = await run(db, userId);
    await db.query("commit");
    return result;
  } catch (error) {
    await db.query("rollback");
    throw error;
  } finally { db.release(); }
}

export function allows(actor: Actor | null, hotelId: string, roles: Role[]): boolean {
  return !!actor && actor.hotelId === hotelId && roles.includes(actor.role);
}
