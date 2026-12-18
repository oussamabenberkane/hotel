/**
 * Guest e-mail rules. `reservations.email` and `day_pass_requests.email` are NOT NULL
 * text columns, so "no e-mail" (phone and walk-in reservations) is stored as "".
 * Every reader goes through these helpers instead of comparing strings, so "", "  "
 * and null/undefined all mean the same thing: nobody to write to.
 */
export function normalizeGuestEmail(value: string | null | undefined): string {
  return (value ?? "").trim();
}

export function hasEmail(value: string | null | undefined): boolean {
  return normalizeGuestEmail(value) !== "";
}
