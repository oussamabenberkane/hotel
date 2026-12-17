import "server-only";
import { withActor } from "@/lib/data/db";
import type { Actor } from "@/lib/types/domain";

export type GuestStay = { id: string; hotelId: string; hotelName: string; hotelCity: string; address: string | null; phone: string | null; email: string | null; room: string | null; arrivalDate: string; departureDate: string; status: "active" | "completed" };
export type MenuItem = { id: string; name: string; description: string; priceDzd: number };
export type GuestOrder = { id: string; status: "new" | "accepted" | "preparing" | "delivered" | "cancelled"; totalDzd: number; createdAt: string };
export type GuestRequest = { id: string; kind: string; detail: string; priority: "normal" | "urgent"; status: "new" | "assigned" | "resolved" | "cancelled"; createdAt: string };
export type GuestMessage = { id: string; senderId: string; body: string; createdAt: string };
export type GuestReview = { rating: number; body: string; createdAt: string };
export type GuestSnapshot = { stay: GuestStay | null; menu: MenuItem[]; orders: GuestOrder[]; requests: GuestRequest[]; messages: GuestMessage[]; review: GuestReview | null };
export type GuestActionResult = { ok: true; id: string } | { ok: false; error: string };

const uuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const date = (value: Date | string) => typeof value === "string" ? value.slice(0, 10) : value.toISOString().slice(0, 10);
const fail = (error: string): GuestActionResult => ({ ok: false, error });

export async function getGuestSnapshot(actor: Actor): Promise<GuestSnapshot> {
  if (actor.role !== "client") throw new Error("Accès refusé");
  return withActor(actor, async (db) => {
    const stays = await db.query(`select s.id, s.hotel_id, s.arrival_date, s.departure_date, s.status,
      h.name as hotel_name, h.city as hotel_city, h.address, h.phone, h.email, r.code as room
      from stays s join hotels h on h.id = s.hotel_id left join rooms r on r.id = s.room_id and r.hotel_id = s.hotel_id
      where s.hotel_id = $1 and s.client_id = $2 and s.status in ('active','completed')
      order by (s.status = 'active') desc, s.departure_date desc limit 1`, [actor.hotelId, actor.userId]);
    const row = stays.rows[0];
    if (!row) return { stay: null, menu: [], orders: [], requests: [], messages: [], review: null };
    const [menu, orders, requests, messages, reviews] = await Promise.all([
      row.status === "active" ? db.query("select id, name, description, price_dzd from menu_items where hotel_id = $1 and available = true order by name", [actor.hotelId]) : Promise.resolve({ rows: [] }),
      db.query("select id, status, total_dzd, created_at from orders where hotel_id = $1 and stay_id = $2 order by created_at desc limit 100", [actor.hotelId, row.id]),
      db.query("select id, kind, detail, priority, status, created_at from service_requests where hotel_id = $1 and stay_id = $2 order by created_at desc limit 100", [actor.hotelId, row.id]),
      db.query("select id, sender_id, body, created_at from messages where hotel_id = $1 and stay_id = $2 order by created_at asc limit 200", [actor.hotelId, row.id]),
      db.query("select rating, body, created_at from reviews where hotel_id = $1 and stay_id = $2 and client_id = $3 limit 1", [actor.hotelId, row.id, actor.userId]),
    ]);
    return {
      stay: { id: row.id, hotelId: row.hotel_id, hotelName: row.hotel_name, hotelCity: row.hotel_city, address: row.address, phone: row.phone, email: row.email, room: row.room, arrivalDate: date(row.arrival_date), departureDate: date(row.departure_date), status: row.status },
      menu: menu.rows.map((r) => ({ id: r.id, name: r.name, description: r.description, priceDzd: r.price_dzd })),
      orders: orders.rows.map((r) => ({ id: r.id, status: r.status, totalDzd: r.total_dzd, createdAt: r.created_at.toISOString() })),
      requests: requests.rows.map((r) => ({ id: r.id, kind: r.kind, detail: r.detail, priority: r.priority, status: r.status, createdAt: r.created_at.toISOString() })),
      messages: messages.rows.map((r) => ({ id: r.id, senderId: r.sender_id, body: r.body, createdAt: r.created_at.toISOString() })),
      review: reviews.rows[0] ? { rating: reviews.rows[0].rating, body: reviews.rows[0].body, createdAt: reviews.rows[0].created_at.toISOString() } : null,
    };
  });
}

async function ownsActiveStay(db: { query: (sql: string, values: unknown[]) => Promise<{ rows: { id: string }[] }> }, actor: Actor, stayId: string) {
  const result = await db.query("select id from stays where id = $1 and hotel_id = $2 and client_id = $3 and status = 'active' for update", [stayId, actor.hotelId, actor.userId]);
  return !!result.rows[0];
}

export async function placeGuestOrder(actor: Actor, stayId: string, key: string, items: { id: string; quantity: number }[]): Promise<GuestActionResult> {
  if (actor.role !== "client" || !uuid(stayId) || !uuid(key) || !Array.isArray(items) || items.length < 1 || items.length > 30 ||
    items.some((item) => !uuid(item.id) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20) || new Set(items.map((item) => item.id)).size !== items.length) return fail("Panier invalide.");
  try {
    return await withActor(actor, async (db) => {
      if (!await ownsActiveStay(db, actor, stayId)) return fail("Ce séjour n’est plus actif.");
      const previous = await db.query("select id from orders where hotel_id = $1 and stay_id = $2 and client_request_key = $3", [actor.hotelId, stayId, key]);
      if (previous.rows[0]) return { ok: true, id: previous.rows[0].id };
      const menu = await db.query("select id, price_dzd from menu_items where hotel_id = $1 and id = any($2::uuid[]) and available = true", [actor.hotelId, items.map((item) => item.id)]);
      if (menu.rows.length !== items.length) return fail("Un article n’est plus disponible. Actualisez la carte.");
      const prices = new Map(menu.rows.map((r) => [r.id as string, r.price_dzd as number]));
      const total = items.reduce((sum, item) => sum + (prices.get(item.id) ?? 0) * item.quantity, 0);
      if (!Number.isSafeInteger(total)) return fail("Montant invalide.");
      const order = await db.query("insert into orders(hotel_id, stay_id, total_dzd, client_request_key) values ($1,$2,$3,$4) returning id", [actor.hotelId, stayId, total, key]);
      for (const item of items) await db.query("insert into order_items(hotel_id, order_id, menu_item_id, quantity, unit_price_dzd) values ($1,$2,$3,$4,$5)", [actor.hotelId, order.rows[0].id, item.id, item.quantity, prices.get(item.id)]);
      return { ok: true, id: order.rows[0].id };
    });
  } catch { return fail("Commande non confirmée. Réessayez avec le même panier."); }
}

export async function createGuestRequest(actor: Actor, stayId: string, key: string, kind: string, detail: string, priority: string): Promise<GuestActionResult> {
  if (actor.role !== "client" || !uuid(stayId) || !uuid(key) || !["ménage", "linge", "maintenance", "autre"].includes(kind) || !["normal", "urgent"].includes(priority) || detail.length > 1000) return fail("Demande invalide.");
  try {
    return await withActor(actor, async (db) => {
      if (!await ownsActiveStay(db, actor, stayId)) return fail("Ce séjour n’est plus actif.");
      const previous = await db.query("select id from service_requests where hotel_id = $1 and stay_id = $2 and client_request_key = $3", [actor.hotelId, stayId, key]);
      if (previous.rows[0]) return { ok: true, id: previous.rows[0].id };
      const result = await db.query(`insert into service_requests(hotel_id, stay_id, kind, detail, priority, client_request_key)
        values ($1,$2,$3,$4,$5,$6) returning id`, [actor.hotelId, stayId, kind, detail.trim(), priority, key]);
      return { ok: true, id: result.rows[0].id };
    });
  } catch { return fail("Demande non confirmée. Réessayez."); }
}

export async function sendGuestMessage(actor: Actor, stayId: string, key: string, body: string): Promise<GuestActionResult> {
  const content = body.trim();
  if (actor.role !== "client" || !uuid(stayId) || !uuid(key) || !content || content.length > 4000) return fail("Message invalide.");
  try {
    return await withActor(actor, async (db) => {
      if (!await ownsActiveStay(db, actor, stayId)) return fail("Ce séjour n’est plus actif.");
      const previous = await db.query("select id from messages where hotel_id = $1 and stay_id = $2 and client_request_key = $3", [actor.hotelId, stayId, key]);
      if (previous.rows[0]) return { ok: true, id: previous.rows[0].id };
      const result = await db.query(`insert into messages(hotel_id, stay_id, sender_id, body, client_request_key)
        values ($1,$2,$3,$4,$5) returning id`, [actor.hotelId, stayId, actor.userId, content, key]);
      return { ok: true, id: result.rows[0].id };
    });
  } catch { return fail("Message non confirmé. Réessayez."); }
}

export async function submitGuestReview(actor: Actor, stayId: string, rating: number, body: string): Promise<GuestActionResult> {
  if (actor.role !== "client" || !uuid(stayId) || !Number.isInteger(rating) || rating < 1 || rating > 5 || body.length > 2000) return fail("Avis invalide.");
  try {
    return await withActor(actor, async (db) => {
      const stay = await db.query("select id from stays where id = $1 and hotel_id = $2 and client_id = $3 and status = 'completed'", [stayId, actor.hotelId, actor.userId]);
      if (!stay.rows[0]) return fail("L’avis est disponible après le séjour.");
      const result = await db.query(`insert into reviews(hotel_id, stay_id, client_id, rating, body) values ($1,$2,$3,$4,$5)
        on conflict (stay_id, client_id) do nothing returning id`, [actor.hotelId, stayId, actor.userId, rating, body.trim()]);
      if (!result.rows[0]) return fail("Un avis a déjà été envoyé pour ce séjour.");
      return { ok: true, id: result.rows[0].id };
    });
  } catch { return fail("Avis non confirmé. Réessayez."); }
}
