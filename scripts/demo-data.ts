/**
 * npm run db:demo: fills a LOCAL database with a few reservations, day passes and a
 * receptionist so the admin screens have something to show. Refuses any non-local database.
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

async function main() {
  const url = process.env.DATABASE_URL ?? "";
  if (!/@(localhost|127\.0\.0\.1|\[::1\])(:|\/)/.test(url)) {
    throw new Error("db:demo only runs against a local database. Refusing.");
  }
  const { closeDb, getDb } = await import("../lib/db/index");
  const { roomTypes, user } = await import("../lib/db/schema");
  const { createReservation, createReservationByStaff } =
    await import("../lib/domain/reservations");
  const { createDayPassRequest } = await import("../lib/domain/day-passes");
  const { createReceptionist, createStaffMember } = await import("../lib/domain/users");
  const { addDays, todayInAlgiers } = await import("../lib/dates");
  const { eq, inArray } = await import("drizzle-orm");

  const { getDemoCredentials } = await import("../lib/demo-accounts");
  const { ensureOwner } = await import("../lib/domain/users");

  const db = getDb();
  // The test accounts behind the login-page buttons (lib/demo-accounts.ts).
  const demoOwner = getDemoCredentials("owner")!;
  const demoAdmin = getDemoCredentials("admin")!;
  const demoReception = getDemoCredentials("receptionist")!;
  await ensureOwner(demoOwner);
  const [owner] = await db.select().from(user).where(eq(user.email, demoOwner.email));
  if (!owner) throw new Error("Could not create the demo owner account.");
  const actor = { id: owner.id, role: "owner" as const };
  const types = await db.select().from(roomTypes);
  const t = (slug: string) => types.find((x) => x.slug === slug)?.id ?? null;
  const today = todayInAlgiers();

  const guest = (
    n: string,
    extra: { checkIn: string; checkOut: string; roomTypeId?: string | null } & Record<
      string,
      unknown
    >,
  ) => ({
    fullName: n,
    email: `${n.toLowerCase().replace(/\s/g, ".")}@demo.local`,
    phone: "0555 12 34 56",
    adults: 2,
    children: 0,
    message: undefined,
    roomsCount: 1,
    roomTypeId: null as string | null,
    ...extra,
  });

  await createReservation(
    guest("Samia Benali", {
      checkIn: addDays(today, 6),
      checkOut: addDays(today, 9),
      roomTypeId: t("vue-mer"),
    }),
  );
  await createReservation(
    guest("Karim Haddad", {
      checkIn: addDays(today, 12),
      checkOut: addDays(today, 14),
      roomTypeId: null,
      children: 2,
    }),
  );
  const a = await createReservationByStaff(
    {
      ...guest("Nadia Mansouri", { checkIn: today, checkOut: addDays(today, 3) }),
      checkIn: today,
      checkOut: addDays(today, 3),
      roomTypeId: t("classique") ?? undefined,
      source: "phone",
      status: "confirmed",
      autoAssign: true,
    },
    actor,
  );
  const b = await createReservationByStaff(
    {
      ...guest("Yacine Brahimi", { checkIn: addDays(today, -1), checkOut: addDays(today, 2) }),
      email: "",
      checkIn: addDays(today, -1),
      checkOut: addDays(today, 2),
      roomTypeId: t("familiale") ?? undefined,
      source: "walk_in",
      status: "checked_in",
      autoAssign: true,
    },
    actor,
  );
  void a;
  void b;

  await createDayPassRequest(
    {
      fullName: "Lina Cherif",
      email: "lina@demo.local",
      phone: "0661 22 33 44",
      visitDate: "2027-07-15",
      adults: 2,
      children: 2,
      message: undefined,
    },
    null,
  );
  await createDayPassRequest(
    {
      fullName: "Omar Said",
      email: "omar@demo.local",
      phone: "0770 11 22 33",
      visitDate: "2027-07-16",
      adults: 3,
      children: 0,
      message: undefined,
    },
    null,
  );

  await createReceptionist(demoReception, actor).catch(() => undefined);
  await createStaffMember(demoAdmin, "admin", actor).catch(() => undefined);
  // Test accounts skip the "temporary password" screen, so one click lands on the dashboard.
  await db
    .update(user)
    .set({ mustChangePassword: false, isActive: true })
    .where(inArray(user.email, [demoOwner.email, demoAdmin.email, demoReception.email]));
  console.log(`demo data ready: ${demoOwner.email} / ${demoAdmin.email} / ${demoReception.email}`);
  await closeDb();
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
