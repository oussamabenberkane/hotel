"use server";

import { headers } from "next/headers";
import { APIError } from "better-auth/api";
import { getAuth } from "@/lib/auth";
import { getDemoCredentials } from "@/lib/demo-accounts";
import { DomainError } from "@/lib/domain/errors";
import { ensureDemoAccount } from "@/lib/domain/users";
import { runAction } from "./result";

/**
 * Signs in as one of the test accounts without the browser ever seeing its password. The account
 * is created (or repaired) first when needed, so the buttons work on a fresh database.
 */
export async function demoSignInAction(role: string) {
  return runAction(async () => {
    const account = getDemoCredentials(role);
    if (!account || (role !== "owner" && role !== "admin" && role !== "receptionist")) {
      throw new DomainError("NOT_FOUND", "Connexion de test indisponible.");
    }
    const credentials = { email: account.email, password: account.password };
    const signIn = async (headerBag: Headers) =>
      getAuth().api.signInEmail({ body: credentials, headers: headerBag });

    await ensureDemoAccount({ name: account.name, ...credentials }, role);
    try {
      await signIn(await headers());
    } catch (error) {
      if (!(error instanceof APIError)) throw error;
      if (error.statusCode !== 401) throw failure(error);
      // The account exists with another password: put the known one back, once.
      await ensureDemoAccount({ name: account.name, ...credentials }, role, {
        resetPassword: true,
      });
      try {
        await signIn(await headers());
      } catch (retry) {
        throw retry instanceof APIError ? failure(retry) : retry;
      }
    }
  });
}

function failure(error: APIError) {
  return new DomainError(
    "INVALID_INPUT",
    error.statusCode === 429
      ? "Trop de tentatives. Réessayez dans quelques minutes."
      : "Connexion de test impossible pour le moment.",
  );
}
