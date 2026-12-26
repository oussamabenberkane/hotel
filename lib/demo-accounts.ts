/**
 * Test account behind the one-click button on the login page: the owner, the only role.
 *
 * Off by default: offered only in development, or where DEMO_LOGIN="true" is set (a preview deploy,
 * say). Never set it on a database holding real accounts: anyone who can open the login page could
 * then sign in as the owner. `npm run db:demo` creates the account (local database only); the
 * credentials can be overridden with DEMO_OWNER_EMAIL / DEMO_OWNER_PASSWORD.
 */
export type DemoAccount = { name: string; description: string; email: string };

export function isDemoLoginEnabled(): boolean {
  return process.env.DEMO_LOGIN === "true" || process.env.NODE_ENV === "development";
}

/** Server only: includes the password. */
export function getDemoCredentials() {
  return {
    email: (process.env.DEMO_OWNER_EMAIL?.trim() || "owner@aqua.local").toLowerCase(),
    password: process.env.DEMO_OWNER_PASSWORD || "OwnerPass-12345",
  };
}

/** What the login page may show: never the password. Null when the feature is off. */
export function getDemoAccount(): DemoAccount | null {
  if (!isDemoLoginEnabled()) return null;
  return {
    name: "Propriétaire",
    description: "Tout l’espace : hôtel, finances et centre IA.",
    email: getDemoCredentials().email,
  };
}
