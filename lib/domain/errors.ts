export type DomainErrorCode =
  | "NOT_FOUND"
  | "INVALID_TRANSITION"
  | "INVALID_INPUT"
  | "MISSING_ROOM_TYPE"
  | "NO_AVAILABILITY"
  | "ROOM_CONFLICT"
  | "ROOMS_NOT_ASSIGNED"
  | "CAPACITY_EXCEEDED"
  | "OUT_OF_SEASON"
  | "RATE_LIMITED";

/** A business-rule failure. Safe to show its message to staff (French, no internals). */
export class DomainError extends Error {
  readonly code: DomainErrorCode;
  constructor(code: DomainErrorCode, message: string) {
    super(message);
    this.name = "DomainError";
    this.code = code;
  }
}

/** Postgres error code (e.g. "23P01" exclusion violation), also through Drizzle's wrapper. */
export function pgErrorCode(error: unknown): string | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current && typeof current === "object"; depth++) {
    const code = (current as { code?: unknown }).code;
    if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) return code;
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}
