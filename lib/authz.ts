import type { UserRole } from "@/lib/db/schema";
import { getSessionUser, type SessionUser } from "@/lib/session";

/**
 * Authorization: the AUTHORITATIVE check. Every server action and route
 * handler that reads or changes staff data calls requireRole() (or
 * requirePermission()) first. proxy.ts only redirects and is a convenience.
 */
export class AuthzError extends Error {
  readonly code: "UNAUTHENTICATED" | "FORBIDDEN";
  constructor(code: "UNAUTHENTICATED" | "FORBIDDEN") {
    super(code === "UNAUTHENTICATED" ? "Connexion requise." : "Accès refusé.");
    this.name = "AuthzError";
    this.code = code;
  }
}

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

/** Pure check, shared by requireRole and the tests. */
export function authorize<U extends { role: UserRole }>(
  user: U | null,
  roles: readonly UserRole[],
): U {
  if (!user) throw new AuthzError("UNAUTHENTICATED");
  if (!roles.includes(user.role)) throw new AuthzError("FORBIDDEN");
  return user;
}

/** Throws AuthzError unless a signed-in, active user has one of `roles`. Returns that user. */
export async function requireRole(...roles: UserRole[]): Promise<SessionUser> {
  return authorize(await getSessionUser(), roles);
}

export async function requirePermission(permission: Permission): Promise<SessionUser> {
  return requireRole(...PERMISSIONS[permission]);
}
