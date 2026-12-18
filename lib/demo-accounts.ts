import type { UserRole } from "@/lib/db/schema";

/**
 * Test accounts behind the one-click buttons on the staff login page.
 *
 * Off by default: they are offered only in development, or where DEMO_LOGIN="true" is set
 * (a preview deploy, say). Never set it on a database holding real accounts: anyone who can
 * open the login page could then sign in as the owner. `npm run db:demo` creates these accounts
 * (local database only); the credentials can be overridden with DEMO_*_EMAIL / DEMO_*_PASSWORD.
 */
export type DemoAccount = {
  role: Extract<UserRole, "owner" | "receptionist">;
  name: string;
  roleLabel: string;
  description: string;
  email: string;
};

const DEFAULTS = {
  owner: { email: "owner@aqua.local", password: "OwnerPass-12345" },
  receptionist: { email: "reception@aqua.local", password: "ReceptionPass-123" },
} as const;

export function isDemoLoginEnabled(): boolean {
  return process.env.DEMO_LOGIN === "true" || process.env.NODE_ENV === "development";
}

function credentials(role: DemoAccount["role"]) {
  const prefix = role === "owner" ? "DEMO_OWNER" : "DEMO_RECEPTION";
  return {
    email: (process.env[`${prefix}_EMAIL`]?.trim() || DEFAULTS[role].email).toLowerCase(),
    password: process.env[`${prefix}_PASSWORD`] || DEFAULTS[role].password,
  };
}

/** Server only: includes the password. */
export function getDemoCredentials(role: string) {
  if (role !== "owner" && role !== "receptionist") return null;
  return credentials(role);
}

/** What the login page may show: never the password. Empty when the feature is off. */
export function listDemoAccounts(): DemoAccount[] {
  if (!isDemoLoginEnabled()) return [];
  return [
    {
      role: "owner",
      name: "Propriétaire",
      roleLabel: "Propriétaire",
      description: "Tout l’espace : équipe, tarifs, chambres et réglages.",
      email: credentials("owner").email,
    },
    {
      role: "receptionist",
      name: "Réception",
      roleLabel: "Réceptionniste",
      description: "Réservations, billets du parc et état des chambres.",
      email: credentials("receptionist").email,
    },
  ];
}
