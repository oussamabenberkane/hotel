import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { site } from "@/content/site";
import { getAuth } from "@/lib/auth";
import { formatLong, todayInAlgiers } from "@/lib/dates";
import { roleLabel } from "@/lib/admin/labels";
import { requireSignedIn } from "@/lib/authz";
import type { SessionUser } from "@/lib/session";
import { AiOverlay } from "./ai/AiOverlay";
import { AdminBrand } from "./Brand";
import { BrandTile } from "@/components/ui/Logo";
import { ExternalIcon, GlobeIcon, LogoutIcon } from "./icons";
import { SidebarNav, type NavCounts } from "./SidebarNav";
import { ToastProvider } from "./Toast";

async function signOut() {
  "use server";
  await requireSignedIn();
  await getAuth().api.signOut({ headers: await headers() });
  redirect("/admin/login");
}

/** "Karim Benaïssa" -> "KB". */
export function initials(name: string): string {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "");
  return letters.join("") || "?";
}

function Avatar({ name, className = "size-9" }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`font-display grid shrink-0 place-items-center rounded-full bg-[#0a4a62] text-xs font-bold text-white ${className}`}
    >
      {initials(name)}
    </span>
  );
}

/** Sidebar + top bar around every staff page. Below 1024px the sidebar becomes an icon rail. */
export function AdminShell({
  user,
  counts,
  ai,
  children,
}: {
  user: SessionUser;
  counts: NavCounts;
  /** Shows the AI showcase (AI_DEMO). */
  ai: boolean;
  children: ReactNode;
}) {
  const pending = counts.pendingReservations + counts.pendingDayPasses;
  return (
    <ToastProvider>
      <div className="flex min-h-svh">
        <aside className="a-sidebar sticky top-0 flex h-svh w-16 shrink-0 flex-col gap-3 overflow-hidden px-3 py-4 lg:w-64">
          <Link
            href="/admin"
            aria-label={`${site.name}, tableau de bord`}
            className="shrink-0 px-1 max-lg:grid max-lg:place-items-center max-lg:px-0"
          >
            <span className="hidden lg:block">
              <AdminBrand />
            </span>
            <BrandTile className="size-9 lg:hidden" />
          </Link>

          <Link
            href="/admin/compte"
            title="Mon compte"
            className="flex shrink-0 items-center gap-3 rounded-2xl bg-white/[0.06] p-2.5 ring-1 ring-white/[0.08] transition-colors hover:bg-white/10 max-lg:hidden [@media(max-height:760px)]:hidden"
          >
            <Avatar name={user.name} className="size-8 !bg-[#0a86ab]" />
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-semibold text-white">{user.name}</span>
              <span className="block truncate text-xs text-[#8fb5c4]">{roleLabel[user.role]}</span>
            </span>
          </Link>

          {/* Only the menu scrolls (on short screens); brand, account and footer stay put. */}
          <div className="a-sidebar-scroll -mx-3 min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-6">
            <SidebarNav role={user.role} counts={counts} ai={ai} />
          </div>

          <div className="flex shrink-0 flex-col gap-2.5 border-t border-white/10 pt-4">
            <Link
              href="/"
              target="_blank"
              rel="noopener"
              title="Voir le site public"
              className="flex items-center justify-between gap-2 px-1 text-xs text-[#8fb5c4] transition-colors hover:text-white max-lg:justify-center"
            >
              <span className="max-lg:sr-only">Voir le site public</span>
              <GlobeIcon className="size-4 lg:hidden" />
              <ExternalIcon className="size-3.5 max-lg:hidden" />
            </Link>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[var(--a-line)] bg-white/85 px-6 backdrop-blur">
            <div className="flex items-center gap-3">
              <Link
                href="/admin/reservations?statut=pending&tri=created&ordre=asc"
                className="flex items-center gap-2 rounded-full border border-[var(--a-line)] bg-white px-3.5 py-1.5 text-[0.8125rem] font-medium shadow-[0_1px_2px_rgb(5_40_58/0.04)]"
              >
                <span
                  className={`size-2 rounded-full ${pending > 0 ? "bg-[var(--a-coral)]" : "bg-[#1fa463]"}`}
                />
                {pending > 0
                  ? `${pending} demande${pending > 1 ? "s" : ""} en attente`
                  : "Tout est à jour"}
              </Link>
              <p className="text-ink-muted hidden text-sm first-letter:uppercase md:block">
                {formatLong(todayInAlgiers())}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/admin/compte"
                title="Mon compte"
                className="flex items-center gap-3 rounded-full py-1 pr-1 pl-3 transition-colors hover:bg-[#e6f0f4]"
              >
                <span className="text-right leading-tight max-md:hidden">
                  <span className="block text-sm font-semibold">{user.name}</span>
                  <span className="text-ink-muted block text-xs">{roleLabel[user.role]}</span>
                </span>
                <Avatar name={user.name} className="size-9" />
              </Link>
              <form action={signOut}>
                <button
                  type="submit"
                  className="a-btn a-btn-quiet a-btn-sm !px-2.5"
                  title="Se déconnecter"
                >
                  <LogoutIcon className="size-[1.125rem]" />
                  <span className="sr-only">Se déconnecter</span>
                </button>
              </form>
            </div>
          </div>
          <main id="contenu" className="mx-auto w-full max-w-[84rem] flex-1 px-6 py-8">
            {children}
          </main>
        </div>
      </div>
      {ai ? <AiOverlay /> : null}
    </ToastProvider>
  );
}
