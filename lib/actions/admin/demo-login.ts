"use server";

import { headers } from "next/headers";
import { APIError } from "better-auth/api";
import { getAuth } from "@/lib/auth";
import { getDemoCredentials, isDemoLoginEnabled } from "@/lib/demo-accounts";
import { DomainError } from "@/lib/domain/errors";
import { runAction } from "./result";

/**
 * Signs in as one of the test accounts without the browser ever seeing its password.
 * Refuses outright unless demo login is enabled (see lib/demo-accounts.ts).
 */
export async function demoSignInAction(role: string) {
  return runAction(async () => {
    const account = isDemoLoginEnabled() ? getDemoCredentials(role) : null;
    if (!account) throw new DomainError("NOT_FOUND", "Connexion de test indisponible.");
    try {
      await getAuth().api.signInEmail({
        body: { email: account.email, password: account.password },
        headers: await headers(),
      });
    } catch (error) {
      if (error instanceof APIError) {
        throw new DomainError(
          "INVALID_INPUT",
          error.statusCode === 429
            ? "Trop de tentatives. Réessayez dans quelques minutes."
            : error.statusCode === 403
              ? "Ce compte de test est désactivé."
              : "Ce compte de test n’existe pas encore. Lancez npm run db:demo.",
        );
      }
      throw error;
    }
  });
}
