import { headers } from "next/headers";
import { getAuth } from "@/lib/auth";
import type { Actor } from "@/lib/domain/actor";
import type { UserRole } from "@/lib/db/schema";
import { STAFF_ROLES } from "@/lib/permissions";

export type SessionUser = Actor & {
  email: string;
  name: string;
  /** Temporary password in use: nothing but the password-change screen may be reached. */
  mustChangePassword: boolean;
};

/** The signed-in, active staff member for this request, or null. Reads the DB session every time. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await getAuth().api.getSession({ headers: await headers() });
  const user = session?.user as
    | {
        id: string;
        email: string;
        name: string;
        role?: string;
        isActive?: boolean;
        mustChangePassword?: boolean;
      }
    | undefined;
  if (!user || user.isActive === false) return null;
  if (!(STAFF_ROLES as readonly (string | undefined)[]).includes(user.role)) return null;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as UserRole,
    mustChangePassword: user.mustChangePassword === true,
  };
}
