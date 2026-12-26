"use server";

import { headers } from "next/headers";
import { APIError } from "better-auth/api";
import { getAuth } from "@/lib/auth";
import { getDemoCredentials } from "@/lib/demo-accounts";
import { DomainError } from "@/lib/domain/errors";
import { ensureDemoAccount } from "@/lib/domain/users";
import { runAction } from "./result";

/**
 * Signs in as the test owner without the browser ever seeing its password. The account
 * is created (or repaired) first when needed, so the button works on a fresh database.
 */
export async function demoSignInAction() {
  return runAction(async () => {
    const account = getDemoCredentials();
    const credentials = { email: account.email, password: account.password };
    const signIn = async (headerBag: Headers) =>
      getAuth().api.signInEmail({ body: credentials, headers: headerBag });

    await ensureDemoAccount({ name: account.name, ...credentials });
    try {
      await signIn(await headers());
    } catch (error) {
      if (!(error instanceof APIError)) throw error;
      if (error.statusCode !== 401) throw failure(error);
      // The account exists with another password: put the known one back, once.
      await ensureDemoAccount(
        { name: account.name, ...credentials },
        {
          resetPassword: true,
        },
      );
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
