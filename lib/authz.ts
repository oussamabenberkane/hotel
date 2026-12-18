import type { UserRole } from "@/lib/db/schema";
import { getSessionUser, type SessionUser } from "@/lib/session";

/**
 * Authorization: the AUTHORITATIVE check. Every server action and route
 * handler that reads or changes staff data calls requireRole() (or
 * requirePermission()) first. proxy.ts only redirects and is a convenience.
 */
export class AuthzError extends Error {
  readonly code: "UNAUTHENTICATED" | "FORBIDDEN" | "PASSWORD_CHANGE_REQUIRED";
  constructor(code: "UNAUTHENTICATED" | "FORBIDDEN" | "PASSWORD_CHANGE_REQUIRED") {
    super(
      code === "UNAUTHENTICATED"
        ? "Connexion requise."
        : code === "PASSWORD_CHANGE_REQUIRED"
          ? "Changez d’abord votre mot de passe temporaire."
          : "Accès refusé.",
    );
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

/**
 * Throws AuthzError unless a signed-in, active user has one of `roles`. Returns that user.
 * A user still on a temporary password is refused (PASSWORD_CHANGE_REQUIRED): every server action
 * and page goes through here, so nothing in /admin works until the password has been changed.
 * Only requireSignedIn() (the password change itself, sign-out) lets such a user through.
 */
export async function requireRole(...roles: UserRole[]): Promise<SessionUser> {
  const user = authorize(await getSessionUser(), roles);
  if (user.mustChangePassword) throw new AuthzError("PASSWORD_CHANGE_REQUIRED");
  return user;
}

/** A signed-in staff member, even one who must still change a temporary password. */
export async function requireSignedIn(): Promise<SessionUser> {
  return authorize(await getSessionUser(), ["owner", "receptionist"]);
}

/** For pages: like requireRole("owner", "receptionist"), redirecting instead of throwing. */
export async function requireStaffPage(): Promise<SessionUser> {
  const { redirect } = await import("next/navigation");
  try {
    return await requireRole("owner", "receptionist");
  } catch (error) {
    if (error instanceof AuthzError) redirect(redirectFor(error));
    throw error;
  }
}

function redirectFor(error: AuthzError): string {
  if (error.code === "UNAUTHENTICATED") return "/admin/login";
  if (error.code === "PASSWORD_CHANGE_REQUIRED") return "/admin/mot-de-passe";
  return "/admin/acces-refuse";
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
    if (error instanceof AuthzError) redirect(redirectFor(error));
    throw error;
  }
}
