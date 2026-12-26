import type { Permission } from "@/lib/authz";

export type AdminNavItem = {
  href: string;
  label: string;
  icon:
    | "home"
    | "inbox"
    | "plus"
    | "bed"
    | "ticket"
    | "sliders"
    | "users"
    | "layers"
    | "wallet"
    | "camera"
    | "bell"
    | "chat"
    | "trend"
    | "bulb"
    | "play";
  /** Hidden for roles without this permission (the server enforces it anyway). */
  permission?: Permission;
  /** Match nested routes too. */
  prefix?: boolean;
  badge?: "pendingReservations" | "pendingDayPasses" | "aiAlerts";
  /** Part of the AI showcase: hidden with AI_DEMO="false". */
  ai?: boolean;
};

export type AdminNavGroup = { label?: string; items: AdminNavItem[] };

export const ADMIN_NAV: AdminNavGroup[] = [
  { items: [{ href: "/admin", label: "Tableau de bord", icon: "home" }] },
  {
    label: "Centre IA",
    items: [
      { href: "/admin/ia", label: "En direct", icon: "camera", permission: "ai.view", ai: true },
      {
        href: "/admin/ia/alertes",
        label: "Alertes",
        icon: "bell",
        permission: "ai.view",
        badge: "aiAlerts",
        ai: true,
      },
      {
        href: "/admin/ia/simulations",
        label: "Simulations",
        icon: "play",
        permission: "ai.view",
        ai: true,
      },
      { href: "/admin/equipe", label: "Équipe", icon: "users", permission: "users.manage" },
      {
        href: "/admin/ia/assistant",
        label: "Assistant",
        icon: "chat",
        permission: "ai.view",
        ai: true,
      },
      {
        href: "/admin/ia/previsions",
        label: "Prévisions",
        icon: "trend",
        permission: "ai.view",
        ai: true,
      },
      {
        href: "/admin/ia/conseils",
        label: "Conseils",
        icon: "bulb",
        permission: "ai.view",
        ai: true,
      },
    ],
  },
  {
    label: "Exploitation",
    items: [
      {
        href: "/admin/reservations",
        label: "Réservations",
        icon: "inbox",
        permission: "reservations.view",
        prefix: true,
        badge: "pendingReservations",
      },
      {
        href: "/admin/reservations/nouvelle",
        label: "Nouvelle réservation",
        icon: "plus",
        permission: "reservations.handle",
      },
      { href: "/admin/chambres", label: "Chambres", icon: "bed", permission: "rooms.status" },
      {
        href: "/admin/billets",
        label: "Billets journée",
        icon: "ticket",
        permission: "daypasses.view",
        prefix: true,
        badge: "pendingDayPasses",
      },
      {
        href: "/admin/billets/valider",
        label: "Valider un billet",
        icon: "ticket",
        permission: "daypasses.view",
      },
    ],
  },
  {
    label: "Direction",
    items: [
      {
        href: "/admin/parametres",
        label: "Réglages et tarifs",
        icon: "sliders",
        permission: "settings.edit",
      },
      {
        href: "/admin/types-de-chambre",
        label: "Types et chambres",
        icon: "layers",
        permission: "roomTypes.edit",
      },
    ],
  },
  {
    label: "Finances",
    items: [
      {
        href: "/admin/finances",
        label: "Vue d’ensemble",
        icon: "wallet",
        permission: "finances.manage",
      },
      {
        href: "/admin/finances/journal",
        label: "Journal",
        icon: "inbox",
        permission: "finances.manage",
      },
      {
        href: "/admin/finances/a-encaisser",
        label: "À encaisser",
        icon: "ticket",
        permission: "finances.manage",
      },
    ],
  },
];
