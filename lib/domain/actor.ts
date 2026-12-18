import type { UserRole } from "@/lib/db/schema";

/** The authenticated staff member performing an operation. Built from the session by requireRole(). */
export type Actor = { id: string; role: UserRole };

/**
 * A guest acting through their unguessable access link. It is NOT a user row: it carries the id of
 * the one reservation / day pass the link opens, and the domain layer only lets it do what
 * GUEST_ACTIONS (lib/permissions.ts) lists, on that single record.
 */
export type GuestActor = { kind: "guest"; via: "token"; subjectId: string };

export type AnyActor = Actor | GuestActor;

export function isGuestActor(actor: AnyActor): actor is GuestActor {
  return "kind" in actor && actor.kind === "guest";
}

/** The user id to store in `handled_by` / `actor_user_id`: null for a guest. */
export function staffId(actor: AnyActor): string | null {
  return isGuestActor(actor) ? null : actor.id;
}

export function guestActor(subjectId: string): GuestActor {
  return { kind: "guest", via: "token", subjectId };
}
