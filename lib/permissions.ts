import type { UserRole } from "@/lib/db/schema";

// Pure and importable from client components (no session, no database).
/**
 * There is ONE role in the app: the owner, who can do everything. Workers have no login: the AI
 * centre (/admin/ia) shows their work to the owner instead.
 *
 * The database enum still knows the former "admin" and "receptionist" values, only so that old
 * accounts keep their name in the reservation history. They can never sign in (lib/session.ts).
 * Nothing is ever hard-deleted: "cancel" replaces delete.
 */
export const STAFF_ROLES = ["owner"] as const satisfies readonly UserRole[];

export const PERMISSIONS = {
  "reservations.view": STAFF_ROLES,
  "reservations.handle": STAFF_ROLES, // confirm, decline, cancel, assign rooms, check-in/out
  "reservations.notes": STAFF_ROLES,
  "daypasses.view": STAFF_ROLES,
  "daypasses.handle": STAFF_ROLES,
  "rooms.status": STAFF_ROLES,
  "rooms.edit": STAFF_ROLES,
  "roomTypes.edit": STAFF_ROLES,
  "prices.edit": STAFF_ROLES,
  "settings.edit": STAFF_ROLES,
  "users.manage": STAFF_ROLES,
  "finances.manage": STAFF_ROLES,
  "ai.view": STAFF_ROLES,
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
