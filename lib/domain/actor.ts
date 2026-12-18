import type { UserRole } from "@/lib/db/schema";

/** The authenticated staff member performing an operation. Built from the session by requireRole(). */
export type Actor = { id: string; role: UserRole };
