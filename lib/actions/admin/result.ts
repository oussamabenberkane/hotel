import { ZodError } from "zod";
import { DomainError, type DomainErrorCode } from "@/lib/domain/errors";
import { AuthzError } from "@/lib/authz";

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | {
      ok: false;
      code:
        | DomainErrorCode
        | "UNAUTHENTICATED"
        | "FORBIDDEN"
        | "PASSWORD_CHANGE_REQUIRED"
        | "INVALID_INPUT"
        | "ERROR";
      message: string;
    };

/**
 * Runs a server-action body and turns expected failures (authz, validation,
 * business rules) into a typed result. Unexpected errors are logged and
 * reported generically, never leaking internals.
 */
export async function runAction<T>(body: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await body() };
  } catch (error) {
    if (error instanceof AuthzError) return { ok: false, code: error.code, message: error.message };
    if (error instanceof DomainError)
      return { ok: false, code: error.code, message: error.message };
    if (error instanceof ZodError) {
      return { ok: false, code: "INVALID_INPUT", message: "Données invalides." };
    }
    console.error("admin action failed", error);
    return { ok: false, code: "ERROR", message: "Une erreur est survenue." };
  }
}
