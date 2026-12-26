"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { can } from "@/lib/permissions";
import { ADMIN_NAV, type AdminNavItem } from "@/lib/admin/nav";
import { useSim } from "./ai/useSim";
import type { UserRole } from "@/lib/db/schema";
import {
  BedIcon,
  BellIcon,
  BulbIcon,
  CameraIcon,
  ChatIcon,
  HomeIcon,
  InboxIcon,
  LayersIcon,
  PlayIcon,
  PlusIcon,
  SlidersIcon,
  TicketIcon,
  TrendIcon,
  UsersIcon,
  WalletIcon,
} from "./icons";

const ICONS = {
  home: HomeIcon,
  inbox: InboxIcon,
  plus: PlusIcon,
  bed: BedIcon,
  ticket: TicketIcon,
  sliders: SlidersIcon,
  users: UsersIcon,
  layers: LayersIcon,
  wallet: WalletIcon,
  camera: CameraIcon,
  bell: BellIcon,
  chat: ChatIcon,
  trend: TrendIcon,
  bulb: BulbIcon,
  play: PlayIcon,
} as const;

export type NavCounts = { pendingReservations: number; pendingDayPasses: number };

function isCurrent(item: AdminNavItem, pathname: string): boolean {
  if (item.href === "/admin") return pathname === "/admin";
  if (pathname === item.href) return true;
  if (!item.prefix) return false;
  // "/admin/reservations" must not light up on "/admin/reservations/nouvelle".
  if (item.href === "/admin/reservations" && pathname.startsWith("/admin/reservations/nouvelle")) {
    return false;
  }
  // Likewise "/admin/billets" and "/admin/billets/valider".
  if (item.href === "/admin/billets" && pathname.startsWith("/admin/billets/valider")) return false;
  return pathname.startsWith(`${item.href}/`);
}

/** Role-aware navigation: entries the role cannot use are not rendered (the server enforces it anyway). */
export function SidebarNav({
  role,
  counts,
  ai = true,
}: {
  role: UserRole;
  counts: NavCounts;
  /** The AI showcase entries (AI_DEMO). */
  ai?: boolean;
}) {
  const { incidents } = useSim();
  const badges = { ...counts, aiAlerts: incidents.filter((i) => i.status !== "close").length };
  const pathname = usePathname();
  const groups = ADMIN_NAV.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) => (ai || !item.ai) && (!item.permission || can(role, item.permission)),
    ),
  })).filter((group) => group.items.length > 0);

  return (
    <nav aria-label="Navigation principale" className="flex flex-col gap-3.5">
      {groups.map((group, index) => (
        <div key={group.label ?? index} className="flex flex-col gap-0.5">
          {group.label ? <p className="a-nav-label max-lg:sr-only">{group.label}</p> : null}
          {group.items.map((item) => {
            const Icon = ICONS[item.icon];
            const count = item.badge ? badges[item.badge] : 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="a-nav-link"
                aria-current={isCurrent(item, pathname) ? "page" : undefined}
                title={item.label}
              >
                <Icon className="size-[1.125rem] shrink-0" />
                <span className="max-lg:sr-only">{item.label}</span>
                {count > 0 ? (
                  <span
                    className="ml-auto min-w-6 rounded-full bg-[var(--a-coral)] px-1.5 text-center text-xs font-bold text-white max-lg:absolute max-lg:top-0.5 max-lg:right-0.5 max-lg:min-w-4 max-lg:px-1 max-lg:text-[0.6875rem]"
                    aria-label={`${count} en attente`}
                  >
                    {count}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
