import type { Permission } from "@/lib/authz";

export type AdminNavItem = {
  href: string;
  label: string;
  icon: "home" | "inbox" | "plus" | "bed" | "ticket" | "sliders" | "users" | "layers" | "wallet";
  /** Hidden for roles without this permission (the server enforces it anyway). */
  permission?: Permission;
  /** Match nested routes too. */
  prefix?: boolean;
  badge?: "pendingReservations" | "pendingDayPasses";
};

export type AdminNavGroup = { label?: string; items: AdminNavItem[] };

export const ADMIN_NAV: AdminNavGroup[] = [
  {
    label: "Exploitation",
    items: [
      { href: "/admin", label: "Tableau de bord", icon: "home" },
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
      { href: "/admin/equipe", label: "Équipe", icon: "users", permission: "users.manage" },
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
