import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * Second line of defence after proxy.ts for page renders. The authoritative
 * checks stay in server actions / route handlers (requireRole in lib/authz.ts).
 */
export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  if (!(await getSessionUser())) redirect("/admin/login");
  return <>{children}</>;
}
