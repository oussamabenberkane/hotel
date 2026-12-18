/**
 * npm run db:demo: fills a LOCAL database with a complete, believable hotel so every screen of every
 * role has something to show. Refuses a remote database unless DEMO_ALLOW_REMOTE names its host and it holds no real data.
 *
 * Safe to re-run: it first EMPTIES the operational data (reservations, day passes, payments, expenses,
 * their history, reference counters, blocked dates), then rebuilds it. Room types, rooms, settings and
 * staff accounts are kept (demo accounts are created or refreshed). Everything goes through the same
 * domain functions the app uses, so statuses, room holds, references and history are all real.
 *
 * Dates are relative to today, so the data is always "current": arrivals today, guests in house,
 * departures today, a park day close to capacity, twelve months of income and expenses...
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

// Never send e-mail from a seed, whatever the environment holds.
delete process.env.RESEND_API_KEY;
// Same rule as db:seed: one-off scripts use the direct connection when there is one.
if (process.env.DATABASE_URL_UNPOOLED) process.env.DATABASE_URL = process.env.DATABASE_URL_UNPOOLED;

async function main() {
  const url = process.env.DATABASE_URL ?? "";
  const isLocal = /@(localhost|127\.0\.0\.1|\[::1\])(:|\/)/.test(url);
  // A remote (demo / production) database is refused unless its host is named explicitly:
  // DEMO_ALLOW_REMOTE=<host of DATABASE_URL>. scripts/seed-demo-on-deploy.mjs sets it for a
  // production build that has DEMO_SEED_ON_DEPLOY=1.
  const host = (() => {
    try {
      return new URL(url).hostname;
    } catch {
      return "";
    }
  })();
  if (!isLocal && (!host || process.env.DEMO_ALLOW_REMOTE !== host)) {
    throw new Error(
      "db:demo only runs against a local database (or a host named in DEMO_ALLOW_REMOTE). Refusing.",
    );
  }

  const { closeDb, getDb } = await import("../lib/db/index");
  const schema = await import("../lib/db/schema");
  const {
    blockedDates,
    dayPassRequests,
    payments,
    reservationEvents,
    reservations,
    roomTypes,
    rooms,
    user,
  } = schema;
  const { seedCatalog } = await import("../lib/db/seed");
  const { createReservation, createReservationByStaff, transitionReservation, addInternalNote } =
    await import("../lib/domain/reservations");
  const { createDayPassRequest, transitionDayPass } = await import("../lib/domain/day-passes");
  const { addGuestNote, markGuestNotesSeen } = await import("../lib/domain/guest-actions");
  const { recordPayment, voidPayment, addExpense, voidExpense } =
    await import("../lib/domain/finance");
  const { createStaffMember, ensureOwner, setUserActive } = await import("../lib/domain/users");
  const { updateSetting } = await import("../lib/domain/settings");
  const { setRoomStatus } = await import("../lib/domain/inventory-admin");
  const { linkForDayPass, linkForReservation } = await import("../lib/domain/guest-access");
  const { guestActor } = await import("../lib/domain/actor");
  const { getDemoCredentials } = await import("../lib/demo-accounts");
  const { addDays, addMonths, startOfMonth, todayInAlgiers } = await import("../lib/dates");
  const { and, asc, eq, inArray, sql } = await import("drizzle-orm");

  type Actor = import("../lib/domain/actor").Actor;
  type Reservation = import("../lib/db/schema").Reservation;
  type DayPassRequest = import("../lib/db/schema").DayPassRequest;
  type ReservationStatus = import("../lib/db/schema").ReservationStatus;
  type DayPassStatus = import("../lib/db/schema").DayPassStatus;
  type PaymentMethod = import("../lib/db/schema").PaymentMethod;

  const db = getDb();

  // On a remote database, never wipe anything that is not demo data (real guests, real money).
  // A previous demo run (every guest e-mail ends with @demo.local) or an empty database is fine.
  if (!isLocal) {
    const [c] = (
      await db.execute<{
        demo: number;
        other_res: number;
        other_pass: number;
        payments: number;
        expenses: number;
      }>(sql`SELECT
        (SELECT count(*) FROM reservations WHERE email LIKE '%@demo.local')::int AS demo,
        (SELECT count(*) FROM reservations WHERE email NOT LIKE '%@demo.local')::int AS other_res,
        (SELECT count(*) FROM day_pass_requests WHERE email NOT LIKE '%@demo.local')::int AS other_pass,
        (SELECT count(*) FROM payments)::int AS payments,
        (SELECT count(*) FROM expenses)::int AS expenses`)
    ).rows;
    console.log(`· remote database (${host}) before the seed:`, JSON.stringify(c));
    // One-off override: DEMO_WIPE_NON_DEMO=<n> accepts wiping up to n non-demo reservations / day
    // passes (the count someone has looked at and agreed to lose). More than n still refuses.
    const allowedNonDemo = Number(process.env.DEMO_WIPE_NON_DEMO) || 0;
    const real =
      !c ||
      c.other_res + c.other_pass > allowedNonDemo ||
      (c.demo === 0 && (c.payments > 0 || c.expenses > 0));
    if (real) {
      throw new Error(
        "REFUSED: the remote database holds data that is not demo data. Nothing was changed.",
      );
    }
  }

  const T = todayInAlgiers();
  const d = (n: number) => addDays(T, n);
  const DAY = 86_400_000;
  const HOUR = 3_600_000;
  const now = () => Date.now();

  /** A local (Algiers, UTC+1) wall-clock time, never later than "now". */
  const at = (date: string, hhmm: string) => {
    const t = new Date(`${date}T${hhmm}:00+01:00`);
    return t.getTime() > now() ? new Date(now() - 60_000) : t;
  };
  const ago = (days: number, hours = 0) => new Date(now() - days * DAY - hours * HOUR);

  // -------------------------------------------------------------------------
  // 1. Clean slate for operational data
  // -------------------------------------------------------------------------
  await db.execute(
    sql`TRUNCATE payments, expenses, reservation_events, reservation_rooms, reservations,
        day_pass_requests, reference_counters, guest_throttle, blocked_dates RESTART IDENTITY CASCADE`,
  );
  await seedCatalog(db);
  await db.update(rooms).set({ status: "available" });
  console.log("· operational data reset");

  // -------------------------------------------------------------------------
  // 2. Staff (the three login-page demo accounts + a realistic team)
  // -------------------------------------------------------------------------
  const demoOwner = getDemoCredentials("owner")!;
  const demoAdmin = getDemoCredentials("admin")!;
  const demoReception = getDemoCredentials("receptionist")!;
  await ensureOwner({ ...demoOwner, name: "Karim Benaïssa" });
  const [ownerRow] = await db.select().from(user).where(eq(user.email, demoOwner.email));
  if (!ownerRow) throw new Error("Could not create the demo owner account.");
  const ownerActor: Actor = { id: ownerRow.id, role: "owner" };
  await db.update(user).set({ name: "Karim Benaïssa" }).where(eq(user.id, ownerRow.id));

  const TEAM_PASSWORD = "DemoPass-123456";
  async function ensureStaff(
    name: string,
    email: string,
    password: string,
    role: "admin" | "receptionist",
    opts: { mustChangePassword?: boolean; active?: boolean } = {},
  ): Promise<Actor> {
    let [row] = await db.select().from(user).where(eq(user.email, email));
    if (!row) {
      await createStaffMember({ name, email, password }, role, ownerActor);
      [row] = await db.select().from(user).where(eq(user.email, email));
    }
    if (!row) throw new Error(`Could not create ${email}`);
    await db
      .update(user)
      .set({ name, role, mustChangePassword: opts.mustChangePassword ?? false, isActive: true })
      .where(eq(user.id, row.id));
    if (opts.active === false) await setUserActive(row.id, false, ownerActor);
    return { id: row.id, role };
  }
  const adminActor = await ensureStaff(
    "Nadia Hamdani",
    demoAdmin.email,
    demoAdmin.password,
    "admin",
  );
  const amel = await ensureStaff(
    "Amel Boukhari",
    demoReception.email,
    demoReception.password,
    "receptionist",
  );
  const sofiane = await ensureStaff(
    "Sofiane Mebarki",
    "sofiane@aqua.local",
    TEAM_PASSWORD,
    "receptionist",
  );
  await ensureStaff("Rania Khelifi", "rania@aqua.local", TEAM_PASSWORD, "admin");
  await ensureStaff("Lilia Haddad", "lilia@aqua.local", TEAM_PASSWORD, "receptionist", {
    mustChangePassword: true,
  });
  await ensureStaff("Mehdi Ouali", "mehdi@aqua.local", TEAM_PASSWORD, "receptionist", {
    active: false,
  });
  console.log("· team ready (owner, 2 admins, 3 receptionists, 1 deactivated)");

  // -------------------------------------------------------------------------
  // 3. Settings: a park open all year so today's gauge and tickets work, a tighter capacity
  // -------------------------------------------------------------------------
  await updateSetting("park.season", { open: "01-01", close: "12-31" }, ownerActor);
  await updateSetting("park.daily_capacity", 400, ownerActor);
  await db.insert(blockedDates).values({
    startDate: d(40),
    endDate: d(46),
    reason: "Fermeture : travaux de la piscine",
  });

  const types = await db.select().from(roomTypes);
  const typeId = (slug: string) => {
    const id = types.find((x) => x.slug === slug)?.id;
    if (!id) throw new Error(`Unknown room type ${slug}`);
    return id;
  };

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------
  const fold = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ".")
      .replace(/^\.|\.$/g, "");
  const emailOf = (name: string) => `${fold(name)}@demo.local`;
  let phoneSeq = 0;
  const phone = () => {
    phoneSeq += 1;
    const n = String(10_000_000 + ((phoneSeq * 7_340_033) % 89_999_999));
    return `0${[5, 6, 7][phoneSeq % 3]}${n.slice(0, 2)} ${n.slice(2, 4)} ${n.slice(4, 6)} ${n.slice(6, 8)}`;
  };

  type Moments = {
    created: Date;
    confirmed?: Date;
    checkedIn?: Date;
    checkedOut?: Date;
    closed?: Date;
  };
  /**
   * The audit trail is append-only (a database trigger rejects UPDATE), so moving its rows to
   * believable moments is queued and applied once at the end, with the trigger off for that
   * short step only (see flushRetimes).
   */
  const retimeQueue: [string, Moments][] = [];
  const retime = async (id: string, t: Moments) => {
    retimeQueue.push([id, t]);
  };
  async function flushRetimes() {
    await db.execute(
      sql`ALTER TABLE reservation_events DISABLE TRIGGER reservation_events_no_change`,
    );
    try {
      for (const [id, t] of retimeQueue) await applyRetime(id, t);
    } finally {
      await db.execute(
        sql`ALTER TABLE reservation_events ENABLE TRIGGER reservation_events_no_change`,
      );
    }
  }

  async function applyRetime(id: string, t: Moments) {
    const events = await db
      .select()
      .from(reservationEvents)
      .where(
        and(
          eq(reservationEvents.reservationId, id),
          inArray(reservationEvents.type, [
            "created",
            "status_changed",
            "rooms_assigned",
            "early_check_out",
          ]),
        ),
      )
      .orderBy(asc(reservationEvents.createdAt));
    let last = t.created;
    for (const e of events) {
      let when: Date | undefined;
      if (e.type === "created") when = t.created;
      else if (e.type === "status_changed") {
        when =
          e.toStatus === "checked_in"
            ? t.checkedIn
            : e.toStatus === "checked_out"
              ? t.checkedOut
              : e.toStatus === "confirmed"
                ? t.confirmed
                : t.closed;
      }
      if (!when || when.getTime() <= last.getTime()) when = new Date(last.getTime() + 60_000);
      if (when.getTime() > now()) when = new Date(now() - 30_000);
      await db
        .update(reservationEvents)
        .set({ createdAt: when })
        .where(eq(reservationEvents.id, e.id));
      last = when;
    }
    await db
      .update(reservations)
      .set({ createdAt: t.created, updatedAt: last })
      .where(eq(reservations.id, id));
  }

  type Spec = {
    name: string;
    ci: string;
    co: string;
    type: string | null;
    final: ReservationStatus;
    source?: "web" | "phone" | "walk_in";
    adults?: number;
    children?: number;
    rooms?: number;
    /** Staff member who confirms / handles. */
    by?: Actor;
    /** Staff member at the desk (check-in / check-out). */
    front?: Actor;
    noEmail?: boolean;
    message?: string;
    /** false: confirmed but no room assigned yet. */
    assign?: boolean;
    cancelledBy?: "guest" | "staff";
    note?: string;
    /** Days since the request came in (default: derived from the dates). */
    ago?: number;
  };

  const bookedBy = new Map<string, Reservation>();

  async function book(s: Spec): Promise<Reservation> {
    const by = s.by ?? ownerActor;
    const front = s.front ?? by;
    const source = s.source ?? "web";
    const base = {
      fullName: s.name,
      phone: phone(),
      checkIn: s.ci,
      checkOut: s.co,
      adults: s.adults ?? 2,
      children: s.children ?? 0,
    };
    const email = s.noEmail ? "" : emailOf(s.name);
    const wantsRooms = s.assign !== false;
    let r: Reservation;

    if (source === "web") {
      r = (
        await createReservation({
          ...base,
          email,
          message: s.message,
          roomTypeId: s.type ? typeId(s.type) : null,
          roomsCount: s.rooms ?? 1,
        })
      ).reservation;
    } else {
      const direct =
        s.final === "pending"
          ? "pending"
          : source === "walk_in" && (s.final === "checked_in" || s.final === "checked_out")
            ? "checked_in"
            : "confirmed";
      r = await createReservationByStaff(
        {
          ...base,
          email: email || undefined,
          message: s.message,
          roomTypeId: s.type ? typeId(s.type) : undefined,
          roomsCount: s.rooms ?? 1,
          source,
          status: direct,
          autoAssign: direct !== "pending" && (wantsRooms || direct === "checked_in"),
        },
        direct === "checked_in" ? front : by,
      );
    }

    const go = async (
      to: ReservationStatus,
      actor: Actor | ReturnType<typeof guestActor>,
      extra = {},
    ) => {
      r = await transitionReservation(r.id, to, actor, s.note ?? null, extra);
    };
    if (s.final !== r.status) {
      if (s.final === "declined") await go("declined", by);
      else if (s.final === "cancelled") {
        if (r.status === "pending") await go("confirmed", by, { autoAssign: wantsRooms });
        await go("cancelled", s.cancelledBy === "guest" ? guestActor(r.id) : by);
      } else {
        if (r.status === "pending") await go("confirmed", by, { autoAssign: wantsRooms });
        if (s.final === "no_show") await go("no_show", front);
        if (s.final === "checked_in" || s.final === "checked_out") {
          if (r.status === "confirmed") await go("checked_in", front);
        }
        if (s.final === "checked_out") await go("checked_out", front, { now: at(s.co, "11:00") });
      }
    }

    // Believable timestamps.
    const created =
      s.ago !== undefined
        ? ago(s.ago, 1 + (phoneSeq % 5))
        : s.ci < T
          ? at(addDays(s.ci, -8), "10:15")
          : ago(3);
    await retime(r.id, {
      created,
      confirmed: new Date(Math.min(created.getTime() + 5 * HOUR, now() - 60_000)),
      checkedIn: at(s.ci, "15:10"),
      checkedOut: at(s.co, "11:05"),
      closed: new Date(Math.min(created.getTime() + 20 * HOUR, now() - 60_000)),
    });
    const [fresh] = await db.select().from(reservations).where(eq(reservations.id, r.id));
    bookedBy.set(s.name, fresh!);
    return fresh!;
  }

  const METHODS: PaymentMethod[] = ["cash", "card", "transfer", "baridimob"];
  let methodSeq = 0;
  const nextMethod = () => METHODS[methodSeq++ % METHODS.length]!;
  const past = (date: string) => (date > T ? T : date);
  const round500 = (n: number) => Math.round(n / 500) * 500;

  async function pay(
    target: { reservationId: string } | { dayPassId: string },
    amount: number,
    paidOn: string,
    opts: { method?: PaymentMethod; by?: Actor; note?: string } = {},
  ) {
    const row = await recordPayment(
      {
        ...target,
        amountDzd: amount,
        method: opts.method ?? nextMethod(),
        paidOn: past(paidOn),
        note: opts.note,
      },
      opts.by ?? ownerActor,
    );
    await db
      .update(payments)
      .set({ createdAt: at(past(paidOn), "12:00") })
      .where(eq(payments.id, row.id));
    return row;
  }

  /** deposit = 30 % a week before arrival, rest on departure; full = everything on arrival; none. */
  async function settle(
    r: Reservation,
    plan: "split" | "full" | "deposit" | "none",
    method?: PaymentMethod,
  ) {
    const total = r.quotedTotalDzd;
    if (!total || plan === "none") return;
    if (plan === "full") {
      await pay({ reservationId: r.id }, total, r.checkIn, { method });
    } else {
      const dep = round500(total * 0.3);
      await pay({ reservationId: r.id }, dep, addDays(r.checkIn, -6), { method });
      if (plan === "split") await pay({ reservationId: r.id }, total - dep, r.checkOut, { method });
    }
  }

  async function note(r: Reservation, text: string, by: Actor) {
    await addInternalNote(r.id, text, by);
  }

  // -------------------------------------------------------------------------
  // 4. Twelve months of history: stays, day passes, expenses (feeds Finances)
  // -------------------------------------------------------------------------
  const PEOPLE = [
    "Samir Belkacem",
    "Amina Rahmani",
    "Farid Khelifi",
    "Nawal Bensaïd",
    "Zoheir Hadjadj",
    "Katia Mebarki",
    "Redouane Aouadi",
    "Sonia Benkhaled",
    "Bilal Merabet",
    "Houda Zerrouki",
    "Ilyes Maamri",
    "Feriel Sahraoui",
    "Mourad Lakhdari",
    "Inès Boukhalfa",
    "Anis Chaouch",
    "Wafa Belaïd",
    "Lotfi Terki",
    "Dalila Messaoudi",
    "Yanis Bouras",
    "Selma Guerroudj",
    "Abdelkader Hamdi",
    "Nesrine Saadi",
    "Hichem Ferhat",
    "Leïla Boumaza",
    "Sid Ali Kaddour",
    "Thinhinane Ouali",
    "Chabane Djerbi",
    "Rym Benamar",
    "Mehdi Slimani",
    "Asma Cherifi",
  ];
  let personSeq = 0;
  const person = () => PEOPLE[personSeq++ % PEOPLE.length]!;
  const SLUGS = ["classique", "vue-mer", "familiale", "suite", "classique", "vue-mer"];
  const FRONT = [amel, sofiane, adminActor];
  const BY = [amel, adminActor, sofiane, ownerActor];
  const SOURCES: ("web" | "phone" | "walk_in")[] = ["web", "phone", "web", "walk_in", "web"];

  let stayN = 0;
  let passN = 0;
  const thisMonth = startOfMonth(T);

  for (let k = 11; k >= 0; k--) {
    const month = addMonths(thisMonth, -k);
    const mm = Number(month.slice(5, 7));
    const summer = mm >= 6 && mm <= 9;
    const monthEnd = k === 0 ? addDays(T, -4) : addDays(addMonths(month, 1), -1);
    const days = summer ? [2, 6, 10, 14, 18, 22, 26] : [4, 12, 19, 25];
    for (const [j, day] of days.entries()) {
      const ci = addDays(month, day - 1);
      const nights = 2 + ((j + k) % 3);
      const co = addDays(ci, nights);
      if (co > monthEnd) continue;
      const source = SOURCES[(j + k) % SOURCES.length]!;
      const r = await book({
        name: person(),
        ci,
        co,
        type: SLUGS[(j + k) % SLUGS.length]!,
        final: "checked_out",
        source,
        adults: 2 + (j % 2),
        children: j % 3 === 0 ? 1 : 0,
        by: BY[(j + k) % BY.length]!,
        front: FRONT[(j + k) % FRONT.length]!,
        noEmail: source === "walk_in",
      });
      stayN += 1;
      // A few stays are left half-paid so "À encaisser" has old entries too.
      const plan = (j + k) % 9 === 4 ? "deposit" : (j + k) % 2 === 0 ? "split" : "full";
      await settle(r, plan);
    }

    // Day passes: the park is busy June-September, quiet the rest of the year.
    const passDays = summer ? [3, 6, 9, 12, 16, 20, 24, 28] : [9, 23];
    for (const [j, day] of passDays.entries()) {
      const visit = addDays(month, day - 1);
      if (visit >= T) continue;
      const group = summer && j % 4 === 0;
      const dp = await newPass({
        name: group ? `Colonie ${person().split(" ")[1]}` : person(),
        visit,
        adults: group ? 28 : 2 + (j % 3),
        children: group ? 22 : (j * 2) % 4,
        final: "used",
        by: FRONT[j % FRONT.length]!,
        pay: "full",
      });
      void dp;
      passN += 1;
    }

    // Expenses of the month (never in the future).
    const spend = async (
      day: number,
      amount: number,
      category: import("../lib/db/schema").ExpenseCategory,
      label: string,
    ) => {
      const spentOn = addDays(month, day - 1);
      if (spentOn > T) return;
      const e = await addExpense({ spentOn, amountDzd: amount, category, label }, ownerActor);
      await db
        .update(schema.expenses)
        .set({ createdAt: at(spentOn, "16:30") })
        .where(eq(schema.expenses.id, e.id));
      return e;
    };
    await spend(27, 130_000, "salaries", "Salaires du personnel");
    await spend(10, summer ? 62_000 : 38_000, "utilities", "Électricité, eau et gaz");
    await spend(15, summer ? 46_000 : 28_000, "supplies", "Linge, produits d’entretien");
    if (summer) await spend(3, 54_000, "supplies", "Chlore et traitement des bassins");
    if (mm % 2 === 0) await spend(8, 15_000, "marketing", "Publicité Facebook et Instagram");
    if (mm % 3 === 0) await spend(14, 60_000, "taxes", "Acompte d’impôts (TAP, IBS)");
    if (mm === 1) await spend(12, 45_000, "other", "Assurance annuelle de l’établissement");
    if (mm === 5) await spend(20, 140_000, "maintenance", "Révision des pompes et des toboggans");
    if (mm === 11) await spend(6, 72_000, "maintenance", "Réparation de la climatisation");
    if (mm === 3) await spend(18, 48_000, "marketing", "Shooting photo et mise à jour du site");
  }
  console.log(`· history: ${stayN} past stays, ${passN} past day passes, 12 months of expenses`);

  // A mistaken expense, voided (stays visible in the journal, struck through).
  const mistake = await addExpense(
    { spentOn: d(-6), amountDzd: 18_000, category: "supplies", label: "Chlore (saisi deux fois)" },
    ownerActor,
  );
  await voidExpense(mistake.id, "Doublon de saisie", ownerActor);
  await addExpense(
    { spentOn: d(-6), amountDzd: 18_000, category: "supplies", label: "Chlore pour les bassins" },
    ownerActor,
  );
  await addExpense(
    {
      spentOn: d(-2),
      amountDzd: 26_500,
      category: "supplies",
      label: "Petit-déjeuner : approvisionnement",
    },
    ownerActor,
  );

  // -------------------------------------------------------------------------
  // 5. Day passes helper (declared as a function expression above its first use through hoisting)
  // -------------------------------------------------------------------------
  async function newPass(s: {
    name: string;
    visit: string;
    adults: number;
    children: number;
    final: DayPassStatus;
    by?: Actor;
    pay?: "full" | "half" | "none";
    message?: string;
    ago?: number;
    cancelledBy?: "guest" | "staff";
  }): Promise<DayPassRequest> {
    const by = s.by ?? amel;
    let p = await createDayPassRequest(
      {
        fullName: s.name,
        email: emailOf(s.name),
        phone: phone(),
        visitDate: s.visit,
        adults: s.adults,
        children: s.children,
        message: s.message,
      },
      null,
    );
    const go = async (to: DayPassStatus, actor: Actor | ReturnType<typeof guestActor>) => {
      p = await transitionDayPass(p.id, to, actor);
    };
    if (s.final === "declined") await go("declined", by);
    else if (s.final === "cancelled")
      await go("cancelled", s.cancelledBy === "guest" ? guestActor(p.id) : by);
    else if (s.final === "confirmed" || s.final === "used") {
      await go("confirmed", by);
      if (s.final === "used") await go("used", by);
    }
    const created = s.ago !== undefined ? ago(s.ago, 2) : at(addDays(s.visit, -4), "09:40");
    await db
      .update(dayPassRequests)
      .set({
        createdAt: created,
        updatedAt:
          s.visit < T
            ? at(s.visit, "11:20")
            : new Date(Math.min(created.getTime() + 4 * HOUR, now())),
      })
      .where(eq(dayPassRequests.id, p.id));
    if (s.final === "confirmed" || s.final === "used") {
      const total = p.estimatedTotalDzd;
      if (s.pay === "full")
        await pay({ dayPassId: p.id }, total, s.visit, {
          method: s.visit < T ? undefined : "cash",
        });
      if (s.pay === "half")
        await pay({ dayPassId: p.id }, round500(total / 2), s.visit, { method: "transfer" });
    }
    const [fresh] = await db.select().from(dayPassRequests).where(eq(dayPassRequests.id, p.id));
    return fresh!;
  }

  // -------------------------------------------------------------------------
  // 6. Right now: guests in house, arrivals and departures today
  // -------------------------------------------------------------------------
  const yacine = await book({
    name: "Yacine Brahimi",
    ci: d(-1),
    co: d(2),
    type: "familiale",
    final: "checked_in",
    source: "walk_in",
    noEmail: true,
    adults: 2,
    children: 2,
    by: amel,
  });
  await pay({ reservationId: yacine.id }, 30_000, d(-1), { method: "cash", by: ownerActor });
  await note(yacine, "Client sans e-mail : envoyer son lien par WhatsApp.", amel);

  const benhamou = await book({
    name: "Famille Benhamou",
    ci: d(-2),
    co: d(1),
    type: "vue-mer",
    final: "checked_in",
    adults: 2,
    children: 1,
    by: adminActor,
    front: sofiane,
    message: "Nous arriverons vers 22h, merci de garder la clé à la réception.",
  });
  await pay({ reservationId: benhamou.id }, 15_000, d(-9), { method: "transfer" });
  await addGuestNote(
    benhamou,
    "Bonjour, serait-il possible d’avoir un lit bébé dans la chambre ?",
    {
      now: ago(0, 3),
    },
  );

  const lefevre = await book({
    name: "M. et Mme Lefèvre",
    ci: d(-1),
    co: d(4),
    type: "suite",
    final: "checked_in",
    by: ownerActor,
    front: amel,
    message: "Séjour pour notre anniversaire de mariage.",
  });
  await pay({ reservationId: lefevre.id }, lefevre.quotedTotalDzd!, d(-1), { method: "card" });
  await note(
    lefevre,
    "Clients fidèles (4e séjour) : surclassement offert, bouteille d’eau et fruits.",
    ownerActor,
  );

  const hocine = await book({
    name: "Hocine Meziane",
    ci: d(-3),
    co: d(0),
    type: "classique",
    final: "checked_in",
    source: "phone",
    by: amel,
    front: amel,
  });
  await pay({ reservationId: hocine.id }, 20_000, d(-3), { method: "cash" });
  await note(hocine, "Solde de 16 000 DA à régler au départ.", amel);

  const sabrina = await book({
    name: "Sabrina Touati",
    ci: d(-1),
    co: d(1),
    type: "classique",
    final: "checked_in",
    source: "walk_in",
    noEmail: true,
    rooms: 2,
    adults: 4,
    by: sofiane,
  });
  await pay({ reservationId: sabrina.id }, sabrina.quotedTotalDzd!, d(-1), { method: "cash" });

  const bouzid = await book({
    name: "Dr Bouzid",
    ci: d(-2),
    co: d(0),
    type: "classique",
    final: "checked_in",
    source: "phone",
    adults: 1,
    by: amel,
    front: sofiane,
  });
  await pay({ reservationId: bouzid.id }, bouzid.quotedTotalDzd!, d(-2), { method: "card" });

  // Arrivals today
  const nadia = await book({
    name: "Nadia Mansouri",
    ci: d(0),
    co: d(3),
    type: "classique",
    final: "confirmed",
    source: "phone",
    by: amel,
    ago: 5,
  });
  await pay({ reservationId: nadia.id }, 10_000, d(-4), { method: "cash" });

  const amrani = await book({
    name: "Rachid et Leïla Amrani",
    ci: d(0),
    co: d(2),
    type: "vue-mer",
    final: "confirmed",
    assign: false,
    by: amel,
    ago: 8,
  });
  await addGuestNote(amrani, "Nous arriverons vers 16h, merci de préparer la chambre.", {
    now: ago(1, 2),
  });
  await markGuestNotesSeen(amrani.id);
  await note(amrani, "Aucune chambre attribuée : choisir une chambre avec vue avant 15h.", amel);

  const walid = await book({
    name: "Walid Slimani",
    ci: d(0),
    co: d(5),
    type: "familiale",
    final: "confirmed",
    adults: 2,
    children: 2,
    by: adminActor,
    ago: 10,
  });
  await pay({ reservationId: walid.id }, 30_000, d(-4), { method: "transfer" });
  const wrong = await pay({ reservationId: walid.id }, 3_000, d(-1), { method: "cash" });
  await voidPayment(wrong.id, "Saisi sur la mauvaise réservation", ownerActor);

  // Recently left, and one who never came
  const lastWeek = await book({
    name: "Amira Belhadj",
    ci: d(-4),
    co: d(-1),
    type: "classique",
    final: "checked_out",
    source: "phone",
    by: amel,
    front: sofiane,
  });
  await settle(lastWeek, "split");
  await book({
    name: "Ramzi Aït Ahmed",
    ci: d(-2),
    co: d(-1),
    type: "classique",
    final: "no_show",
    source: "phone",
    by: sofiane,
  });

  // Upcoming, confirmed
  const imane = await book({
    name: "Imane Cherifi",
    ci: d(3),
    co: d(6),
    type: "vue-mer",
    final: "confirmed",
    by: sofiane,
    ago: 4,
  });
  await pay({ reservationId: imane.id }, 15_000, d(-2), { method: "baridimob" });
  const dauphins = await book({
    name: "Association Les Dauphins",
    ci: d(7),
    co: d(9),
    type: "classique",
    final: "confirmed",
    rooms: 3,
    adults: 6,
    by: adminActor,
    ago: 6,
    message:
      "Sortie de fin d’année de notre club de natation : trois chambres côte à côte si possible.",
  });
  void dauphins;
  const sofia = await book({
    name: "Sofia Benyoucef",
    ci: d(11),
    co: d(14),
    type: "suite",
    final: "confirmed",
    adults: 2,
    children: 2,
    by: ownerActor,
    ago: 9,
  });
  await pay({ reservationId: sofia.id }, 30_000, d(-5), { method: "transfer" });
  await note(sofia, "Réveillon : champagne demandé, menu enfants.", ownerActor);

  // Pending requests, oldest first matters
  const lydia = await book({
    name: "Lydia Hamidi",
    ci: d(2),
    co: d(4),
    type: "vue-mer",
    final: "pending",
    ago: 4,
    message: "Merci de confirmer rapidement, nous voyageons de loin.",
  });
  await addGuestNote(lydia, "Bonjour, avez-vous bien reçu notre demande ?", { now: ago(0, 5) });
  await book({
    name: "Samia Benali",
    ci: d(6),
    co: d(9),
    type: "vue-mer",
    final: "pending",
    ago: 2,
    message: "Anniversaire de mariage : une chambre avec vue sur la mer serait idéale.",
  });
  await book({
    name: "Karim Haddad",
    ci: d(12),
    co: d(14),
    type: null,
    final: "pending",
    ago: 1,
    children: 2,
    message: "Nous hésitons entre une chambre familiale et une vue mer : que conseillez-vous ?",
  });
  await book({
    name: "Amine Ziani",
    ci: d(20),
    co: d(23),
    type: "classique",
    final: "pending",
    ago: 0,
    adults: 1,
  });
  await book({
    name: "Meriem Kaci",
    ci: d(25),
    co: d(30),
    type: "familiale",
    final: "pending",
    ago: 1,
    adults: 2,
    children: 3,
    message: "Trois enfants (2, 5 et 9 ans) : un lit d’appoint est-il possible ?",
  });
  await book({
    name: "Tarek Boudiaf",
    ci: d(9),
    co: d(11),
    type: "suite",
    final: "pending",
    ago: 3,
    message: "Voyage d’affaires, besoin d’un bureau et d’une facture au nom de l’entreprise.",
  });
  await book({
    name: "Mme Ferhat",
    ci: d(5),
    co: d(7),
    type: "classique",
    final: "pending",
    source: "phone",
    by: amel,
    ago: 1,
  });

  // Closed requests
  await book({
    name: "Hakim Zidane",
    ci: d(8),
    co: d(10),
    type: "classique",
    final: "cancelled",
    cancelledBy: "guest",
    ago: 6,
  });
  await book({
    name: "Lamia Rezig",
    ci: d(4),
    co: d(6),
    type: "vue-mer",
    final: "cancelled",
    source: "phone",
    by: amel,
    cancelledBy: "staff",
    note: "Demande du client : changement de plans.",
    ago: 7,
  });
  await book({
    name: "Famille Ouyahia",
    ci: d(15),
    co: d(18),
    type: "familiale",
    final: "declined",
    by: adminActor,
    note: "Plus de disponibilité sur ces dates.",
    ago: 5,
    children: 2,
  });
  console.log("· reservations: in house, arrivals, upcoming, pending, closed");

  // -------------------------------------------------------------------------
  // 7. Day passes around today (capacity 400)
  // -------------------------------------------------------------------------
  const lina = await newPass({
    name: "Lina Cherif",
    visit: T,
    adults: 2,
    children: 2,
    final: "used",
    pay: "full",
    by: amel,
  });
  const omar = await newPass({
    name: "Omar Said",
    visit: T,
    adults: 3,
    children: 0,
    final: "confirmed",
    by: amel,
  });
  const bouzidFam = await newPass({
    name: "Famille Bouzid",
    visit: T,
    adults: 2,
    children: 3,
    final: "confirmed",
    pay: "full",
    by: sofiane,
  });
  await newPass({
    name: "École Les Mimosas",
    visit: T,
    adults: 4,
    children: 30,
    final: "confirmed",
    pay: "half",
    by: adminActor,
    message: "Sortie scolaire : 30 élèves et 4 accompagnateurs.",
  });
  await newPass({
    name: "Club Sportif El Bahdja",
    visit: T,
    adults: 20,
    children: 12,
    final: "used",
    pay: "full",
    by: adminActor,
  });
  await newPass({
    name: "Nassim Aït Ali",
    visit: T,
    adults: 2,
    children: 1,
    final: "pending",
    ago: 0,
  });
  await newPass({
    name: "Yasmine Brahimi",
    visit: T,
    adults: 1,
    children: 0,
    final: "pending",
    ago: 0,
    message: "Possible de venir un peu après 14h ?",
  });

  await newPass({
    name: "Famille Hadjadj",
    visit: d(1),
    adults: 2,
    children: 2,
    final: "confirmed",
    by: amel,
  });
  await newPass({
    name: "Sortie d’entreprise Cosider",
    visit: d(1),
    adults: 30,
    children: 10,
    final: "confirmed",
    pay: "half",
    by: adminActor,
  });
  await newPass({
    name: "Colonie Les Sirènes",
    visit: d(1),
    adults: 15,
    children: 25,
    final: "confirmed",
    by: sofiane,
  });
  await newPass({
    name: "Hanane Belkacem",
    visit: d(1),
    adults: 2,
    children: 0,
    final: "pending",
    ago: 1,
  });
  await newPass({
    name: "Réda Messaoud",
    visit: d(1),
    adults: 4,
    children: 2,
    final: "pending",
    ago: 0,
  });

  // A day almost full: 370 / 400 confirmed. The 50-person group does not fit; the family does.
  const full = d(2);
  await newPass({
    name: "Colonie Les Dauphins",
    visit: full,
    adults: 30,
    children: 40,
    final: "confirmed",
    by: adminActor,
  });
  await newPass({
    name: "Colonie Les Étoiles",
    visit: full,
    adults: 25,
    children: 35,
    final: "confirmed",
    by: adminActor,
  });
  await newPass({
    name: "Sortie d’entreprise Cevital",
    visit: full,
    adults: 60,
    children: 10,
    final: "confirmed",
    by: adminActor,
  });
  await newPass({
    name: "Mariage Boudjemaa (invités)",
    visit: full,
    adults: 50,
    children: 20,
    final: "confirmed",
    by: adminActor,
  });
  await newPass({
    name: "Association Tala Bounane",
    visit: full,
    adults: 40,
    children: 20,
    final: "confirmed",
    by: sofiane,
  });
  await newPass({
    name: "Famille Haddad élargie",
    visit: full,
    adults: 25,
    children: 15,
    final: "confirmed",
    by: sofiane,
  });
  await newPass({
    name: "Centre aéré de la Soummam",
    visit: full,
    adults: 30,
    children: 20,
    final: "pending",
    ago: 1,
    message: "Groupe de 50 : acceptez-vous une réservation de dernière minute ?",
  });
  await newPass({
    name: "Famille Lamri",
    visit: full,
    adults: 6,
    children: 4,
    final: "pending",
    ago: 0,
  });

  await newPass({
    name: "Karima Boudaoud",
    visit: d(3),
    adults: 2,
    children: 2,
    final: "cancelled",
    cancelledBy: "guest",
    ago: 3,
  });
  await newPass({
    name: "Nabil Sebti",
    visit: d(5),
    adults: 5,
    children: 0,
    final: "declined",
    by: amel,
    ago: 2,
  });
  await newPass({
    name: "Soraya Mekki",
    visit: d(7),
    adults: 2,
    children: 3,
    final: "confirmed",
    by: amel,
  });
  await newPass({
    name: "Association Les Amis du Rivage",
    visit: d(10),
    adults: 18,
    children: 6,
    final: "pending",
    ago: 2,
  });
  await newPass({
    name: "Fouad Lahmar",
    visit: d(-1),
    adults: 2,
    children: 1,
    final: "used",
    pay: "full",
    by: amel,
  });
  await newPass({
    name: "Ghania Tebbal",
    visit: d(-3),
    adults: 3,
    children: 2,
    final: "declined",
    by: sofiane,
    ago: 6,
  });
  console.log("· day passes: today, tomorrow, a nearly full day, closed ones");

  await flushRetimes();

  // -------------------------------------------------------------------------
  // 8. Room board: one in cleaning, one in maintenance, guests' rooms occupied
  // -------------------------------------------------------------------------
  await db.execute(sql`
    UPDATE rooms SET status = 'occupied'
    WHERE id IN (
      SELECT rr.room_id FROM reservation_rooms rr
      JOIN reservations r ON r.id = rr.reservation_id
      WHERE rr.active AND r.status = 'checked_in')`);
  const free = await db
    .select()
    .from(rooms)
    .where(eq(rooms.status, "available"))
    .orderBy(asc(rooms.number));
  const pickFree = (n: string) => free.find((room) => room.number === n);
  const cleaning = pickFree("106");
  const maintenance = pickFree("205");
  if (cleaning) await setRoomStatus(cleaning.id, "cleaning");
  if (maintenance) await setRoomStatus(maintenance.id, "maintenance");

  // -------------------------------------------------------------------------
  // 9. Summary
  // -------------------------------------------------------------------------
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
  const counts = await db.execute<{ what: string; n: number }>(sql`
    SELECT 'reservations' what, count(*)::int n FROM reservations
    UNION ALL SELECT 'day passes', count(*)::int FROM day_pass_requests
    UNION ALL SELECT 'payments', count(*)::int FROM payments
    UNION ALL SELECT 'expenses', count(*)::int FROM expenses`);
  console.log("\n" + counts.rows.map((r) => `${r.n} ${r.what}`).join(" · "));

  const reservationLink = (r: Reservation | undefined) => (r ? linkForReservation(r) : null);
  const dayPassLink = (p: DayPassRequest) => linkForDayPass(p);
  const lines: [string, string | null][] = [
    ["Séjour en cours (chambre visible)", reservationLink(bookedBy.get("Famille Benhamou"))],
    ["Séjour en cours, client sans e-mail", reservationLink(bookedBy.get("Yacine Brahimi"))],
    ["Arrivée aujourd’hui, sans chambre", reservationLink(bookedBy.get("Rachid et Leïla Amrani"))],
    ["Demande en attente (annulable)", reservationLink(bookedBy.get("Lydia Hamidi"))],
    ["Réservation confirmée à venir", reservationLink(bookedBy.get("Imane Cherifi"))],
    ["Réservation annulée", reservationLink(bookedBy.get("Hakim Zidane"))],
    ["Réservation refusée", reservationLink(bookedBy.get("Famille Ouyahia"))],
    ["Billet confirmé avec QR (à valider)", dayPassLink(omar)],
    ["Billet confirmé et payé (à valider)", dayPassLink(bouzidFam)],
    ["Billet déjà utilisé", dayPassLink(lina)],
  ];
  console.log("\nLiens client (App client, sans compte), ouvrez-les sur " + base + " :");
  for (const [label, link] of lines) console.log(`  - ${label}\n    ${link}`);
  console.log(
    "\nRecherche sur /sejour : référence + e-mail, par ex. " +
      `${bookedBy.get("Lydia Hamidi")?.reference} + ${emailOf("Lydia Hamidi")}`,
  );
  console.log("\nComptes (page de connexion : boutons « test », ou à la main) :");
  console.log(`  - Propriétaire  ${demoOwner.email} / ${demoOwner.password}`);
  console.log(`  - Administrateur ${demoAdmin.email} / ${demoAdmin.password}`);
  console.log(`  - Réception     ${demoReception.email} / ${demoReception.password}`);
  console.log(
    `  - Autres (mot de passe ${TEAM_PASSWORD}) : sofiane@aqua.local (réception), rania@aqua.local (admin),`,
  );
  console.log("    lilia@aqua.local (doit changer son mot de passe), mehdi@aqua.local (désactivé)");
  await closeDb();
}

main().catch((e) => {
  console.error(e instanceof Error ? (e.stack ?? e.message) : e);
  process.exitCode = 1;
});
