import { randomInt } from "node:crypto";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { APIError } from "better-auth/api";
import { getAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { user, type UserRole } from "@/lib/db/schema";
import type { Actor } from "./actor";
import { DomainError } from "./errors";

export { MIN_PASSWORD_LENGTH } from "./password-rules";
import { MIN_PASSWORD_LENGTH } from "./password-rules";

// No 0/O/1/l/I: the password is read out or typed from a screen.
const PASSWORD_ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** A random temporary password (16 characters, ~93 bits), shown once to the owner. */
export function generateTemporaryPassword(length = 16): string {
  return Array.from({ length }, () => PASSWORD_ALPHABET[randomInt(PASSWORD_ALPHABET.length)]).join(
    "",
  );
}

export const newStaffSchema = z.object({
  name: z.string().trim().min(2, "Indiquez un nom.").max(120),
  email: z.string().trim().toLowerCase().max(254).email("E-mail invalide."),
  password: z
    .string()
    .min(
      MIN_PASSWORD_LENGTH,
      `Le mot de passe doit faire au moins ${MIN_PASSWORD_LENGTH} caractères.`,
    )
    .max(128),
});
export type NewStaffInput = z.input<typeof newStaffSchema>;

/**
 * Creates a staff account with a credential (email + password). Public sign-up
 * is disabled in Better Auth, so this goes through its internal adapter.
 * Authorization is the caller's job: only an owner may call it (see
 * lib/actions/admin/users.ts); the seed script calls it for the first owner.
 */
async function createStaffUser(
  input: NewStaffInput,
  role: UserRole,
  options: { mustChangePassword: boolean },
) {
  const data = newStaffSchema.parse(input);
  const db = getDb();
  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, data.email));
  if (existing) throw new DomainError("INVALID_INPUT", "Un compte existe déjà avec cet e-mail.");

  const ctx = await getAuth().$context;
  const hash = await ctx.password.hash(data.password);
  const created = await ctx.internalAdapter.createUser(
    {
      email: data.email,
      name: data.name,
      emailVerified: true,
      role,
      isActive: true,
      mustChangePassword: options.mustChangePassword,
    },
    { method: "admin" },
  );
  await ctx.internalAdapter.linkAccount({
    userId: created.id,
    providerId: "credential",
    accountId: created.id,
    password: hash,
  });
  return { id: created.id, email: data.email, name: data.name, role };
}

/** Roles the owner may hand out from the Équipe page. Owners are never created from the UI. */
export const ASSIGNABLE_ROLES = ["admin", "receptionist"] as const;
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

export function createStaffMember(input: NewStaffInput, role: AssignableRole, actor: Actor) {
  if (actor.role !== "owner") throw new DomainError("INVALID_INPUT", "Réservé au propriétaire.");
  if (!ASSIGNABLE_ROLES.includes(role)) throw new DomainError("INVALID_INPUT", "Rôle invalide.");
  // The owner passes the password on (generated, shown once): it is temporary by definition.
  return createStaffUser(input, role, { mustChangePassword: true });
}

export function createReceptionist(input: NewStaffInput, actor: Actor) {
  return createStaffMember(input, "receptionist", actor);
}

/** Seed only: the first owner, who chose their own password (so no forced change). Idempotent: an existing account is kept (password untouched) and made owner. */
export async function ensureOwner(input: NewStaffInput) {
  const email = newStaffSchema.shape.email.parse(input.email);
  const db = getDb();
  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
  if (existing) {
    await db
      .update(user)
      .set({ role: "owner", isActive: true, updatedAt: new Date() })
      .where(eq(user.id, existing.id));
    return { id: existing.id, created: false };
  }
  const created = await createStaffUser(input, "owner", { mustChangePassword: false });
  return { id: created.id, created: true };
}

/**
 * The one-click test accounts (lib/demo-accounts.ts): creates the account when it is missing and
 * keeps it usable (right role, active, no forced password change). With `resetPassword` the
 * password is put back to the known one. Authorization is the caller's job.
 */
export async function ensureDemoAccount(
  input: NewStaffInput,
  role: UserRole,
  options: { resetPassword?: boolean } = {},
) {
  const data = newStaffSchema.parse(input);
  const db = getDb();
  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, data.email));
  if (!existing) {
    await createStaffUser(data, role, { mustChangePassword: false });
    return;
  }
  await db
    .update(user)
    .set({ role, isActive: true, mustChangePassword: false, updatedAt: new Date() })
    .where(eq(user.id, existing.id));
  if (options.resetPassword) {
    const ctx = await getAuth().$context;
    await ctx.internalAdapter.updatePassword(existing.id, await ctx.password.hash(data.password));
  }
}

/** Deactivates / reactivates an account (accounts are never deleted). The last active owner cannot be deactivated. */
export async function setUserActive(userId: string, isActive: boolean, actor: Actor) {
  if (actor.role !== "owner") throw new DomainError("INVALID_INPUT", "Réservé au propriétaire.");
  const db = getDb();
  await db.transaction(async (tx) => {
    const [target] = await tx.select().from(user).where(eq(user.id, userId)).for("update");
    if (!target) throw new DomainError("NOT_FOUND", "Compte introuvable.");
    if (!isActive && target.role === "owner") {
      const others = await tx
        .select({ id: user.id })
        .from(user)
        .where(and(eq(user.role, "owner"), eq(user.isActive, true), ne(user.id, userId)));
      if (others.length === 0) {
        throw new DomainError("INVALID_INPUT", "Impossible de désactiver le dernier propriétaire.");
      }
    }
    await tx.update(user).set({ isActive, updatedAt: new Date() }).where(eq(user.id, userId));
  });
  if (!isActive) {
    // End the account's open sessions right away.
    const ctx = await getAuth().$context;
    await ctx.internalAdapter.deleteUserSessions(userId);
  }
}

/**
 * Owner only: sets a new temporary password on an admin or receptionist account and ends its
 * open sessions. Returns the password: the caller shows it once, it is never stored in clear.
 * Owner accounts are not reset from here.
 */
export async function resetStaffPassword(userId: string, actor: Actor): Promise<string> {
  if (actor.role !== "owner") throw new DomainError("INVALID_INPUT", "Réservé au propriétaire.");
  const [target] = await getDb().select().from(user).where(eq(user.id, userId));
  if (!target) throw new DomainError("NOT_FOUND", "Compte introuvable.");
  if (target.role === "owner") {
    throw new DomainError(
      "INVALID_INPUT",
      "Le mot de passe d’un propriétaire se change depuis son propre compte.",
    );
  }
  return setTemporaryPassword(userId);
}

/**
 * Replaces the account's password with a generated temporary one, forces a change at the next
 * sign-in and ends every open session. Returns the password: callers show it once. No authorization
 * here: resetStaffPassword (owner, receptionists only) and scripts/reset-owner.ts call it.
 */
export async function setTemporaryPassword(userId: string): Promise<string> {
  const password = generateTemporaryPassword();
  const ctx = await getAuth().$context;
  await ctx.internalAdapter.updatePassword(userId, await ctx.password.hash(password));
  await getDb()
    .update(user)
    .set({ mustChangePassword: true, updatedAt: new Date() })
    .where(eq(user.id, userId));
  await ctx.internalAdapter.deleteUserSessions(userId);
  return password;
}

/** CLI recovery for a locked-out owner (npm run owner:reset). The account must exist and be an owner. */
export async function resetOwnerPassword(email: string): Promise<{ id: string; password: string }> {
  const normalized = newStaffSchema.shape.email.parse(email);
  const [target] = await getDb().select().from(user).where(eq(user.email, normalized));
  if (!target) throw new DomainError("NOT_FOUND", `Aucun compte avec l’e-mail ${normalized}.`);
  if (target.role !== "owner") {
    throw new DomainError("INVALID_INPUT", `${normalized} n’est pas un compte propriétaire.`);
  }
  // A deactivated owner stays deactivated: reactivating is a deliberate act in Équipe.
  return { id: target.id, password: await setTemporaryPassword(target.id) };
}

/**
 * Changes the signed-in user's own password (the current one is verified by Better Auth), signs
 * out their other sessions and clears the "temporary password" flag. `headers` carry the session.
 */
export async function changeOwnPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  headers: Headers,
): Promise<void> {
  if (newPassword === currentPassword) {
    throw new DomainError(
      "INVALID_INPUT",
      "Le nouveau mot de passe doit être différent de l’actuel.",
    );
  }
  if (newPassword.length < MIN_PASSWORD_LENGTH || newPassword.length > 128) {
    throw new DomainError(
      "INVALID_INPUT",
      `Le mot de passe doit faire entre ${MIN_PASSWORD_LENGTH} et 128 caractères.`,
    );
  }
  try {
    await getAuth().api.changePassword({
      headers,
      body: { currentPassword, newPassword, revokeOtherSessions: true },
    });
  } catch (error) {
    if (error instanceof APIError && (error.statusCode === 400 || error.statusCode === 401)) {
      throw new DomainError("INVALID_INPUT", "Le mot de passe actuel est incorrect.");
    }
    throw error;
  }
  await getDb()
    .update(user)
    .set({ mustChangePassword: false, updatedAt: new Date() })
    .where(eq(user.id, userId));
}
