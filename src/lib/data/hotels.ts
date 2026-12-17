import "server-only";
import { pool, withActor } from "./db";
import type { HotelDetail, HotelSummary, StayInquiry } from "@/lib/discovery/contracts";
import type { Actor, ActiveStay, InquiryRecord, Message, Order, Result, ServiceRequest } from "@/lib/types/domain";
import { AQUA_HOTEL_SLUG } from "./aqua-hotel";

const ok = <T>(data: T): Result<T> => ({ data, error: null });
const deny = <T>(): Result<T> => ({ data: null, error: "FORBIDDEN" });
const uuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

function mapHotel(row: Record<string, unknown>): HotelDetail {
  return {
    id: String(row.id), slug: String(row.slug), name: String(row.name), city: String(row.city), district: String(row.district),
    tagline: String(row.tagline), description: String(row.description), category: row.category as HotelDetail["category"],
    amenities: row.amenities as string[], indicativePriceDzd: row.indicative_price_dzd as number | null,
    address: row.address as string | null, phone: row.phone as string | null, email: row.email as string | null,
    photos: row.photos as HotelDetail["photos"], isDemo: false,
  };
}

export async function listPublishedHotels(): Promise<HotelSummary[]> {
  const result = await pool().query("select * from hotels where slug = $1 and published = true", [AQUA_HOTEL_SLUG]);
  return result.rows.map(mapHotel);
}
export async function getPublishedHotel(slug: string): Promise<HotelDetail | null> {
  if (slug !== AQUA_HOTEL_SLUG) return null;
  const result = await pool().query("select * from hotels where slug = $1 and published = true", [AQUA_HOTEL_SLUG]);
  return result.rows[0] ? mapHotel(result.rows[0]) : null;
}

/** Public write: only a published, real hotel; validation is repeated in SQL constraints and RLS. */
export async function createStayInquiry(input: StayInquiry): Promise<Result<{ id: string }>> {
  if (!input || typeof input !== "object" || typeof input.hotelId !== "string" ||
    typeof input.fullName !== "string" || typeof input.email !== "string" ||
    typeof input.phone !== "string" || typeof input.message !== "string" ||
    typeof input.arrivalDate !== "string" || typeof input.departureDate !== "string")
    return { data: null, error: "INVALID_INPUT" };
  const name = input.fullName?.trim();
  const email = input.email?.trim().toLowerCase();
  const phone = input.phone?.trim() ?? "";
  const message = input.message?.trim() ?? "";
  const date = /^\d{4}-\d{2}-\d{2}$/;
  if (!uuid(input.hotelId) || !name || name.length < 2 || name.length > 100 || !email || email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || phone.length > 30 || message.length > 1000 ||
    !date.test(input.arrivalDate) || !date.test(input.departureDate) || input.departureDate <= input.arrivalDate ||
    !Number.isInteger(input.guests) || input.guests < 1 || input.guests > 20) return { data: null, error: "INVALID_INPUT" };
  try {
    return await withActor(null, async (db) => {
      const result = await db.query<{ id: string }>(
        `insert into stay_inquiries(hotel_id, full_name, email, phone, arrival_date, departure_date, guests, message)
         select id, $2, $3, $4, $5::date, $6::date, $7, $8 from hotels where id = $1 and slug = $9 and published = true
         returning id`, [input.hotelId, name, email, phone, input.arrivalDate, input.departureDate, input.guests, message, AQUA_HOTEL_SLUG]);
      return result.rows[0] ? ok(result.rows[0]) : { data: null, error: "NOT_FOUND" };
    });
  } catch { return { data: null, error: "UNAVAILABLE" }; }
}

export async function listHotelInquiries(actor: Actor | null, hotelId: string): Promise<Result<InquiryRecord[]>> {
  if (!actor || actor.hotelId !== hotelId || !["staff", "admin"].includes(actor.role)) return deny();
  return withActor(actor, async (db) => {
    const rows = await db.query("select * from stay_inquiries where hotel_id = $1 order by created_at desc limit 100", [hotelId]);
    return ok(rows.rows.map((r) => ({ id: r.id, hotelId: r.hotel_id, fullName: r.full_name, email: r.email, phone: r.phone, arrivalDate: r.arrival_date.toISOString().slice(0,10), departureDate: r.departure_date.toISOString().slice(0,10), guests: r.guests, message: r.message, status: r.status, createdAt: r.created_at.toISOString() })));
  });
}

export async function getActiveStay(actor: Actor | null, hotelId: string): Promise<Result<ActiveStay | null>> {
  if (!actor || actor.hotelId !== hotelId || actor.role !== "client") return deny();
  return withActor(actor, async (db) => {
    const result = await db.query("select * from stays where hotel_id = $1 and client_id = $2 and status = 'active' order by arrival_date desc limit 1", [hotelId, actor.userId]);
    const r = result.rows[0];
    return ok(r ? { id: r.id, hotelId: r.hotel_id, clientId: r.client_id, roomId: r.room_id, arrivalDate: r.arrival_date.toISOString().slice(0,10), departureDate: r.departure_date.toISOString().slice(0,10), status: "active" as const } : null);
  });
}

export async function listStayActivity(actor: Actor | null, hotelId: string, stayId: string): Promise<Result<{ orders: Order[]; requests: ServiceRequest[]; messages: Message[] }>> {
  if (!actor || actor.hotelId !== hotelId || !uuid(stayId)) return deny();
  return withActor(actor, async (db) => {
    const stay = await db.query("select id from stays where hotel_id = $1 and id = $2 and (client_id = $3 or $4 in ('staff','admin'))", [hotelId, stayId, actor.userId, actor.role]);
    if (!stay.rows[0]) return deny();
    const [orders, requests, messages] = await Promise.all([
      db.query("select * from orders where hotel_id = $1 and stay_id = $2 order by created_at desc", [hotelId, stayId]),
      db.query("select * from service_requests where hotel_id = $1 and stay_id = $2 order by created_at desc", [hotelId, stayId]),
      db.query("select * from messages where hotel_id = $1 and stay_id = $2 order by created_at desc", [hotelId, stayId]),
    ]);
    return ok({
      orders: orders.rows.map((r) => ({ id: r.id, hotelId: r.hotel_id, stayId: r.stay_id, status: r.status, totalDzd: r.total_dzd, createdAt: r.created_at.toISOString() })),
      requests: requests.rows.map((r) => ({ id: r.id, hotelId: r.hotel_id, stayId: r.stay_id, kind: r.kind, detail: r.detail, status: r.status, createdAt: r.created_at.toISOString() })),
      messages: messages.rows.map((r) => ({ id: r.id, hotelId: r.hotel_id, stayId: r.stay_id, senderId: r.sender_id, body: r.body, createdAt: r.created_at.toISOString() })),
    });
  });
}
