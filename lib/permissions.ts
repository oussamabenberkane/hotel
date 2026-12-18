import type { UserRole } from "@/lib/db/schema";

// Pure and importable from client components (no session, no database).
/**
 * What each role may do. Nothing is ever hard-deleted: "cancel" replaces delete.
 *  - owner: everything.
 *  - receptionist: handle reservations and day passes, change room status, add notes.
 */
export const PERMISSIONS = {
  "reservations.view": ["owner", "receptionist"],
  "reservations.handle": ["owner", "receptionist"], // confirm, decline, cancel, assign rooms, check-in/out
  "reservations.notes": ["owner", "receptionist"],
  "daypasses.view": ["owner", "receptionist"],
  "daypasses.handle": ["owner", "receptionist"],
  "rooms.status": ["owner", "receptionist"],
  "rooms.edit": ["owner"],
  "roomTypes.edit": ["owner"],
  "prices.edit": ["owner"],
  "settings.edit": ["owner"],
  "users.manage": ["owner"],
} as const satisfies Record<string, readonly UserRole[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: UserRole, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly UserRole[]).includes(role);
}
