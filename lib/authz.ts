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

export { PERMISSIONS, can, type Permission } from "@/lib/permissions";
import { PERMISSIONS, type Permission } from "@/lib/permissions";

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

/**
 * For pages: like requirePermission, but a signed-in user without the permission is sent to
 * the "accès réservé" screen and a visitor without a session to the login page.
 * (Server actions keep using requirePermission: they answer with a typed result.)
 */
export async function requirePagePermission(permission: Permission): Promise<SessionUser> {
  const { redirect } = await import("next/navigation");
  try {
    return await requirePermission(permission);
  } catch (error) {
    if (error instanceof AuthzError) {
      redirect(error.code === "UNAUTHENTICATED" ? "/admin/login" : "/admin/acces-refuse");
    }
    throw error;
  }
}
