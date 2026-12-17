import "server-only";
import { withActor } from "@/lib/data/db";
import { hashPassword } from "@/lib/auth/session";
import type { Actor } from "@/lib/types/domain";

export type QueueKind = "inquiry" | "order" | "request" | "message";
export type WorkItem = { id: string; kind: QueueKind; title: string; detail: string; status: string; assignee: string | null; assigneeId: string | null; version: number; createdAt: string; meta: string; note?: string; reply?: string; thread?: { body:string; sender:string; at:string }[]; history: { detail: string; at: string }[] };
export type AdminData = { stays: { id: string; client: string; room: string | null; arrival: string; departure: string; status: string }[]; rooms: { id: string; code: string; name: string; active: boolean }[]; users: { id: string; name: string; email: string; role: string }[]; menu: { id: string; name: string; description: string; price: number; available: boolean }[]; hotel: { name: string; city: string; district: string; tagline: string; description: string; address: string; phone: string; email: string; published: boolean } };
export type WorkSnapshot = { items: WorkItem[]; colleagues: { id: string; name: string }[]; admin: AdminData | null };
export type WorkResult = { ok: true } | { ok: false; error: string };
const uuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s);
const iso = (value: Date | string) => new Date(value).toISOString();
const day = (value: Date | string) => typeof value === "string" ? value.slice(0, 10) : value.toISOString().slice(0, 10);
const bad = (error: string): WorkResult => ({ ok: false, error });

export async function getWorkSnapshot(actor: Actor): Promise<WorkSnapshot> {
  if (actor.role === "client") throw new Error("Accès refusé");
  return withActor(actor, async db => {
    const [inq, orders, requests, messages, colleagues, events, conversation] = await Promise.all([
      db.query(`select i.*, u.full_name as assignee_name from stay_inquiries i left join users u on u.id=i.assigned_to where i.hotel_id=$1 order by i.created_at desc limit 150`, [actor.hotelId]),
      db.query(`select o.*, u.full_name as assignee_name, r.code as room, coalesce(lines.detail,'') as lines from orders o join stays s on s.id=o.stay_id and s.hotel_id=o.hotel_id left join rooms r on r.id=s.room_id and r.hotel_id=s.hotel_id left join users u on u.id=o.assigned_to left join lateral (select string_agg(oi.quantity::text || ' × ' || mi.name, ', ' order by mi.name) as detail from order_items oi join menu_items mi on mi.id=oi.menu_item_id and mi.hotel_id=oi.hotel_id where oi.order_id=o.id and oi.hotel_id=o.hotel_id) lines on true where o.hotel_id=$1 order by o.created_at desc limit 150`, [actor.hotelId]),
      db.query(`select q.*, u.full_name as assignee_name, r.code as room from service_requests q join stays s on s.id=q.stay_id and s.hotel_id=q.hotel_id left join rooms r on r.id=s.room_id and r.hotel_id=s.hotel_id left join users u on u.id=q.assigned_to where q.hotel_id=$1 order by q.created_at desc limit 150`, [actor.hotelId]),
      db.query(`select s.id, s.created_at, t.status, coalesce(t.version,0) as version, t.assigned_to, u.full_name as assignee_name, r.code as room, m.body, m.created_at as message_at from stays s join lateral (select body, created_at from messages where hotel_id=s.hotel_id and stay_id=s.id order by created_at desc limit 1) m on true left join message_triage t on t.hotel_id=s.hotel_id and t.stay_id=s.id left join users u on u.id=t.assigned_to left join rooms r on r.id=s.room_id and r.hotel_id=s.hotel_id where s.hotel_id=$1 order by m.created_at desc limit 150`, [actor.hotelId]),
      db.query(`select u.id,u.full_name from memberships m join users u on u.id=m.user_id where m.hotel_id=$1 and m.role in ('staff','admin') and u.disabled_at is null order by u.full_name`, [actor.hotelId]),
      db.query(`select entity_type,entity_id,detail,created_at from operation_events where hotel_id=$1 order by created_at desc limit 600`, [actor.hotelId]),
      db.query(`select m.stay_id,m.body,m.created_at,u.full_name from messages m join users u on u.id=m.sender_id where m.hotel_id=$1 order by m.created_at desc limit 1000`, [actor.hotelId]),
    ]);
    const histories = new Map<string, { detail: string; at: string }[]>();
    for (const e of events.rows) { const key = `${e.entity_type}:${e.entity_id}`; const list = histories.get(key) ?? []; list.push({ detail: e.detail, at: iso(e.created_at) }); histories.set(key, list); }
    const threads = new Map<string,{body:string;sender:string;at:string}[]>();
    for (const m of conversation.rows.reverse()) { const list=threads.get(m.stay_id)??[]; list.push({body:m.body,sender:m.full_name,at:iso(m.created_at)}); threads.set(m.stay_id,list); }
    const item = (kind: QueueKind, id: string, title: string, detail: string, status: string, assignee: string | null, assigneeId: string | null, version: number, createdAt: Date, meta: string, note?: string, reply?: string): WorkItem => ({ id, kind, title, detail, status, assignee, assigneeId, version, createdAt: iso(createdAt), meta, note, reply, thread:kind==="message"?threads.get(id):undefined, history: histories.get(`${kind}:${id}`) ?? [] });
    const items = [
      ...inq.rows.map(r => item("inquiry", r.id, r.full_name, r.message || "Demande de séjour", r.status, r.assignee_name, r.assigned_to, r.version, r.created_at, `${r.email} · ${r.phone || "Sans téléphone"} · ${day(r.arrival_date)} au ${day(r.departure_date)} · ${r.guests} pers.`, r.internal_note, r.reply)),
      ...orders.rows.map(r => item("order", r.id, `Commande · ${r.room ? `chambre ${r.room}` : "séjour"}`, `${r.lines || "Articles indisponibles"} · ${r.total_dzd.toLocaleString("fr-DZ")} DZD`, r.status, r.assignee_name, r.assigned_to, r.version, r.created_at, `Séjour ${r.stay_id.slice(0, 8)}`)),
      ...requests.rows.map(r => item("request", r.id, `${r.kind} · ${r.room ? `chambre ${r.room}` : "séjour"}`, r.detail, r.status, r.assignee_name, r.assigned_to, r.version, r.created_at, r.priority === "urgent" ? "Urgent" : "Normal")),
      ...messages.rows.map(r => item("message", r.id, `Échange · ${r.room ? `chambre ${r.room}` : "séjour"}`, r.body, r.status || "new", r.assignee_name, r.assigned_to, r.version, r.message_at, `Séjour ${r.id.slice(0, 8)}`)),
    ];
    let admin: AdminData | null = null;
    if (actor.role === "admin") {
      const [stays, rooms, users, menu, hotel] = await Promise.all([
        db.query(`select s.id,u.full_name as client,r.code as room,s.arrival_date,s.departure_date,s.status from stays s join users u on u.id=s.client_id left join rooms r on r.id=s.room_id and r.hotel_id=s.hotel_id where s.hotel_id=$1 order by s.arrival_date desc limit 150`, [actor.hotelId]),
        db.query(`select id,code,name,active from rooms where hotel_id=$1 order by code`, [actor.hotelId]),
        db.query(`select u.id,u.full_name,u.email,m.role from memberships m join users u on u.id=m.user_id where m.hotel_id=$1 order by u.full_name`, [actor.hotelId]),
        db.query(`select id,name,description,price_dzd,available from menu_items where hotel_id=$1 order by name`, [actor.hotelId]),
        db.query(`select name,city,district,tagline,description,address,phone,email,published from hotels where id=$1`, [actor.hotelId]),
      ]);
      const h = hotel.rows[0];
      admin = { stays: stays.rows.map(r => ({ id:r.id, client:r.client, room:r.room, arrival:day(r.arrival_date), departure:day(r.departure_date), status:r.status })), rooms: rooms.rows.map(r => ({ id:r.id, code:r.code, name:r.name, active:r.active })), users: users.rows.map(r => ({ id:r.id, name:r.full_name, email:r.email, role:r.role })), menu: menu.rows.map(r => ({ id:r.id, name:r.name, description:r.description, price:r.price_dzd, available:r.available })), hotel: { name:h.name, city:h.city, district:h.district, tagline:h.tagline, description:h.description, address:h.address ?? "", phone:h.phone ?? "", email:h.email ?? "", published:h.published } };
    }
    return { items, colleagues: colleagues.rows.map(r => ({ id:r.id, name:r.full_name })), admin };
  });
}

export async function updateWork(actor: Actor, kind: QueueKind, id: string, version: number, status: string, assignedTo: string, note: string, reply: string): Promise<WorkResult> {
  if (actor.role === "client" || !uuid(id) || !Number.isInteger(version) || version < 0 || note.length > 2000 || reply.length > 2000 || (assignedTo && !uuid(assignedTo))) return bad("Modification invalide.");
  const states: Record<QueueKind, string[]> = { inquiry:["new","in_progress","closed"], order:["new","accepted","preparing","delivered","cancelled"], request:["new","assigned","resolved","cancelled"], message:["new","in_progress","closed"] };
  if (!states[kind].includes(status)) return bad("État invalide.");
  try { return await withActor(actor, async db => {
    if (assignedTo) { const member = await db.query("select 1 from memberships m join users u on u.id=m.user_id where m.hotel_id=$1 and m.user_id=$2 and m.role in ('staff','admin') and u.disabled_at is null", [actor.hotelId,assignedTo]); if (!member.rowCount) return bad("Responsable indisponible."); }
    const table = { inquiry:"stay_inquiries", order:"orders", request:"service_requests", message:"message_triage" }[kind];
    if (kind === "message") await db.query("insert into message_triage(hotel_id,stay_id) select hotel_id,id from stays where hotel_id=$1 and id=$2 on conflict do nothing", [actor.hotelId,id]);
    const old = await db.query(`select status,version,assigned_to from ${table} where hotel_id=$1 and ${kind === "message" ? "stay_id" : "id"}=$2 for update`, [actor.hotelId,id]);
    if (!old.rows[0]) return bad("Élément introuvable.");
    if (old.rows[0].version !== version) return bad("Cet élément a changé. Actualisez avant de réessayer.");
    const fields = kind === "inquiry" ? ",internal_note=$5,reply=$6" : "";
    const args = kind === "inquiry" ? [actor.hotelId,id,status,assignedTo || null,note.trim(),reply.trim()] : [actor.hotelId,id,status,assignedTo || null];
    await db.query(`update ${table} set status=$3,assigned_to=$4,updated_at=now(),version=version+1${fields} where hotel_id=$1 and ${kind === "message" ? "stay_id" : "id"}=$2`, args);
    await db.query("insert into operation_events(hotel_id,entity_type,entity_id,actor_id,detail) values ($1,$2,$3,$4,$5)", [actor.hotelId,kind,id,actor.userId,`État : ${status}. ${assignedTo ? "Responsable attribué." : "Sans responsable."}${note.trim() ? " Note mise à jour." : ""}${reply.trim() ? " Réponse enregistrée." : ""}`]);
    return { ok:true };
  }); } catch { return bad("Modification non confirmée. Réessayez."); }
}

export async function sendWorkMessage(actor: Actor, stayId: string, body: string): Promise<WorkResult> {
  if (actor.role === "client" || !uuid(stayId) || !body.trim() || body.length > 4000) return bad("Message invalide.");
  try { return await withActor(actor, async db => {
    const stay = await db.query("select 1 from stays where hotel_id=$1 and id=$2", [actor.hotelId,stayId]); if (!stay.rowCount) return bad("Séjour introuvable.");
    await db.query("insert into messages(hotel_id,stay_id,sender_id,body) values ($1,$2,$3,$4)", [actor.hotelId,stayId,actor.userId,body.trim()]);
    await db.query("insert into operation_events(hotel_id,entity_type,entity_id,actor_id,detail) values ($1,'message',$2,$3,'Réponse envoyée au client.')", [actor.hotelId,stayId,actor.userId]); return { ok:true };
  }); } catch { return bad("Message non confirmé."); }
}

export async function adminChange(actor: Actor, type: string, data: Record<string,string>): Promise<WorkResult> {
  if (actor.role !== "admin") return bad("Accès réservé à l’administration.");
  const id = data.id ?? ""; const text = (key:string,max:number) => (data[key] ?? "").trim().slice(0,max);
  try { return await withActor(actor, async db => {
    let entityId = id; let detail = "";
    if (type === "room-create") { const code=text("code",30), name=text("name",100); if (!code || !name) return bad("Code et nom requis."); const r=await db.query("insert into rooms(hotel_id,code,name) values ($1,$2,$3) returning id",[actor.hotelId,code,name]); entityId=r.rows[0].id; detail="Chambre créée."; }
    else if (type === "room-toggle" && uuid(id)) { const r=await db.query("update rooms set active=not active where hotel_id=$1 and id=$2 returning id",[actor.hotelId,id]); if (!r.rowCount) return bad("Chambre introuvable."); detail="Disponibilité de la chambre modifiée."; }
    else if (type === "room-save" && uuid(id)) { const code=text("code",30),name=text("name",100); if (!code||!name) return bad("Code et nom requis."); const r=await db.query("update rooms set code=$3,name=$4 where hotel_id=$1 and id=$2 returning id",[actor.hotelId,id,code,name]); if(!r.rowCount) return bad("Chambre introuvable."); detail="Chambre modifiée."; }
    else if (type === "menu-create") { const name=text("name",100),description=text("description",500),price=Number(data.price); if (!name || !Number.isSafeInteger(price) || price < 0) return bad("Article ou prix invalide."); const r=await db.query("insert into menu_items(hotel_id,name,description,price_dzd) values ($1,$2,$3,$4) returning id",[actor.hotelId,name,description,price]); entityId=r.rows[0].id; detail="Article ajouté."; }
    else if (type === "menu-toggle" && uuid(id)) { const r=await db.query("update menu_items set available=not available where hotel_id=$1 and id=$2 returning id",[actor.hotelId,id]); if (!r.rowCount) return bad("Article introuvable."); detail="Disponibilité de l’article modifiée."; }
    else if (type === "menu-save" && uuid(id)) { const name=text("name",100),description=text("description",500),price=Number(data.price); if(!name||!Number.isSafeInteger(price)||price<0) return bad("Article ou prix invalide."); const r=await db.query("update menu_items set name=$3,description=$4,price_dzd=$5 where hotel_id=$1 and id=$2 returning id",[actor.hotelId,id,name,description,price]); if(!r.rowCount) return bad("Article introuvable."); detail="Article modifié."; }
    else if (type === "stay-create") { const client=data.client, room=data.room || null, arrival=data.arrival, departure=data.departure; if (!uuid(client) || (room && !uuid(room)) || !/^\d{4}-\d{2}-\d{2}$/.test(arrival) || !/^\d{4}-\d{2}-\d{2}$/.test(departure) || departure <= arrival) return bad("Séjour invalide."); const member=await db.query("select 1 from memberships where hotel_id=$1 and user_id=$2 and role='client'",[actor.hotelId,client]); if (!member.rowCount) return bad("Client absent de cet hôtel."); if (room) { const rr=await db.query("select 1 from rooms where hotel_id=$1 and id=$2 and active",[actor.hotelId,room]); if (!rr.rowCount) return bad("Chambre indisponible."); } const r=await db.query("insert into stays(hotel_id,client_id,room_id,arrival_date,departure_date) values ($1,$2,$3,$4,$5) returning id",[actor.hotelId,client,room,arrival,departure]); entityId=r.rows[0].id; detail="Séjour créé."; }
    else if (type === "stay-status" && uuid(id) && ["planned","active","completed","cancelled"].includes(data.status)) { const r=await db.query("update stays set status=$3 where hotel_id=$1 and id=$2 and status <> $3 returning id",[actor.hotelId,id,data.status]); if (!r.rowCount) return bad("Séjour introuvable ou déjà modifié."); detail=`Séjour : ${data.status}.`; }
    else if (type === "stay-room" && uuid(id)) { const room=data.room||null; if(room&&!uuid(room)) return bad("Chambre invalide."); if(room){const check=await db.query("select 1 from rooms where hotel_id=$1 and id=$2 and active",[actor.hotelId,room]);if(!check.rowCount)return bad("Chambre indisponible.");}const r=await db.query("update stays set room_id=$3 where hotel_id=$1 and id=$2 returning id",[actor.hotelId,id,room]);if(!r.rowCount)return bad("Séjour introuvable.");detail="Chambre du séjour modifiée."; }
    else if (type === "user-create") { const email=text("email",254).toLowerCase(), name=text("name",100), password=data.password ?? "", role=data.role; if (!name || !/^\S+@\S+\.\S+$/.test(email) || password.length < 12 || !["client","staff"].includes(role)) return bad("Utilisateur invalide. Mot de passe : 12 caractères minimum."); const hash=await hashPassword(password); const found=await db.query("select id from users where email=$1",[email]); if (found.rows[0]) entityId=found.rows[0].id; else { const r=await db.query("insert into users(email,full_name,password_hash) values ($1,$2,$3) returning id",[email,name,hash]); entityId=r.rows[0].id; } const m=await db.query("insert into memberships(user_id,hotel_id,role) values ($1,$2,$3) on conflict do nothing returning user_id",[entityId,actor.hotelId,role]); if (!m.rowCount) return bad("Cet utilisateur appartient déjà à cet hôtel."); detail="Utilisateur ajouté."; }
    else if (type === "user-role" && uuid(id) && ["client","staff"].includes(data.role)) { const r=await db.query("update memberships set role=$3 where hotel_id=$1 and user_id=$2 and role <> 'admin' and role <> $3 returning user_id",[actor.hotelId,id,data.role]); if (!r.rowCount) return bad("Rôle inchangé ou utilisateur introuvable."); detail="Rôle modifié."; }
    else if (type === "hotel-save") { const name=text("name",100),city=text("city",100),district=text("district",100); if (!name || !city || !district) return bad("Nom, ville et quartier requis."); await db.query("update hotels set name=$2,city=$3,district=$4,tagline=$5,description=$6,address=$7,phone=$8,email=$9,updated_at=now() where id=$1",[actor.hotelId,name,city,district,text("tagline",200),text("description",4000),text("address",200),text("phone",30),text("email",254)]); entityId=actor.hotelId; detail="Informations de l’hôtel modifiées."; }
    else if (type === "hotel-publish") { await db.query("update hotels set published=not published,updated_at=now() where id=$1",[actor.hotelId]); entityId=actor.hotelId; detail="Publication de l’hôtel modifiée."; }
    else return bad("Action invalide.");
    const category = type.split("-")[0];
    await db.query("insert into operation_events(hotel_id,entity_type,entity_id,actor_id,detail) values ($1,$2,$3,$4,$5)",[actor.hotelId,category,entityId,actor.userId,detail]); return { ok:true };
  }); } catch { return bad("Modification non confirmée. Vérifiez les données et réessayez."); }
}
