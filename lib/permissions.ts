import type { UserRole } from "@/lib/db/schema";

// Pure and importable from client components (no session, no database).
/**
 * What each role may do. Nothing is ever hard-deleted: "cancel" replaces delete.
 *  - owner: everything, including prices and the team.
 *  - admin: the day-to-day manager. Everything a receptionist does, plus rooms, room types and
 *    settings. Never prices, and never staff accounts.
 *  - receptionist: handle reservations and day passes, change room status, add notes.
 */
export const STAFF_ROLES = [
  "owner",
  "admin",
  "receptionist",
] as const satisfies readonly UserRole[];

export const PERMISSIONS = {
  "reservations.view": STAFF_ROLES,
  "reservations.handle": STAFF_ROLES, // confirm, decline, cancel, assign rooms, check-in/out
  "reservations.notes": STAFF_ROLES,
  "daypasses.view": STAFF_ROLES,
  "daypasses.handle": STAFF_ROLES,
  "rooms.status": STAFF_ROLES,
  "rooms.edit": ["owner", "admin"],
  "roomTypes.edit": ["owner", "admin"],
  "prices.edit": ["owner"],
  "settings.edit": ["owner", "admin"],
  "users.manage": ["owner"],
  "finances.manage": ["owner"], // payments, expenses and every money figure
} as const satisfies Record<string, readonly UserRole[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: UserRole, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly UserRole[]).includes(role);
}

/**
 * What a guest holding an access link may do. Deliberately tiny, and always limited to the one
 * reservation / day pass the link opens (enforced in the domain layer, not here).
 */
export const GUEST_ACTIONS = ["reservation.cancel", "reservation.note", "day_pass.cancel"] as const;
export type GuestAction = (typeof GUEST_ACTIONS)[number];

export function guestCan(action: string): action is GuestAction {
  return (GUEST_ACTIONS as readonly string[]).includes(action);
}
