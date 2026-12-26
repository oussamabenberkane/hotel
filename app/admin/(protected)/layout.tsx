import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { getDb } from "@/lib/db";
import { dayPassRequests, reservations } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";
import { isAiDemoEnabled } from "@/lib/ai/config";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * Second line of defence after proxy.ts for page renders. The authoritative
 * checks stay in server actions / route handlers (requireRole in lib/authz.ts).
 */
export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  // Temporary password: nothing else in /admin until it has been changed (also enforced in requireRole).
  if (user.mustChangePassword) redirect("/admin/mot-de-passe");

  const db = getDb();
  const [[res], [pass]] = await Promise.all([
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(reservations)
      .where(eq(reservations.status, "pending")),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(dayPassRequests)
      .where(eq(dayPassRequests.status, "pending")),
  ]);
  return (
    <AdminShell
      user={user}
      ai={isAiDemoEnabled()}
      counts={{ pendingReservations: res?.n ?? 0, pendingDayPasses: pass?.n ?? 0 }}
    >
      {children}
    </AdminShell>
  );
}
