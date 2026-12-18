import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { Logo } from "@/components/ui/Logo";
import { getAuth } from "@/lib/auth";
import { formatLong, todayInAlgiers } from "@/lib/dates";
import { roleLabel } from "@/lib/admin/labels";
import { requireRole } from "@/lib/authz";
import type { SessionUser } from "@/lib/session";
import { LogoutIcon, UserIcon } from "./icons";
import { SidebarNav, type NavCounts } from "./SidebarNav";
import { ToastProvider } from "./Toast";

async function signOut() {
  "use server";
  await requireRole("owner", "receptionist");
  await getAuth().api.signOut({ headers: await headers() });
  redirect("/admin/login");
}

/** Sidebar + top bar around every staff page. Below 1024px the sidebar becomes an icon rail. */
export function AdminShell({
  user,
  counts,
  children,
}: {
  user: SessionUser;
  counts: NavCounts;
  children: ReactNode;
}) {
  return (
    <ToastProvider>
      <div className="admin flex min-h-svh">
        <aside className="bg-accent-900 sticky top-0 flex h-svh w-16 shrink-0 flex-col gap-6 overflow-y-auto px-3 py-4 lg:w-64">
          <Link href="/admin" aria-label="Aquahotel, tableau de bord" className="px-1 pt-1">
            <span className="hidden lg:block">
              <Logo tone="light" />
            </span>
            <svg
              aria-hidden="true"
              viewBox="0 0 32 32"
              className="text-primary-200 mx-auto size-8 lg:hidden"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
            >
              <path d="M3 12c3.5 0 3.5 3 7 3s3.5-3 7-3 3.5 3 7 3 2.5-1.5 5-1.5" />
              <path d="M3 20c3.5 0 3.5 3 7 3s3.5-3 7-3 3.5 3 7 3 2.5-1.5 5-1.5" />
            </svg>
          </Link>
          <SidebarNav role={user.role} counts={counts} />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[var(--a-line)] bg-white/80 px-6 backdrop-blur">
            <p className="text-ink-muted text-sm first-letter:uppercase">
              {formatLong(todayInAlgiers())}
            </p>
            <div className="flex items-center gap-1">
              <Link href="/admin/compte" className="a-btn a-btn-quiet a-btn-sm" title="Mon compte">
                <UserIcon className="size-[1.125rem]" />
                <span className="text-left leading-tight">
                  <span className="block">{user.name}</span>
                  <span className="text-ink-muted block text-xs font-normal">
                    {roleLabel[user.role]}
                  </span>
                </span>
              </Link>
              <form action={signOut}>
                <button type="submit" className="a-btn a-btn-quiet a-btn-sm" title="Se déconnecter">
                  <LogoutIcon className="size-[1.125rem]" />
                  <span className="max-md:sr-only">Se déconnecter</span>
                </button>
              </form>
            </div>
          </div>
          <main id="contenu" className="mx-auto w-full max-w-[84rem] flex-1 px-6 py-7">
            {children}
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}
