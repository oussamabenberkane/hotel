import type { UserRole } from "@/lib/db/schema";

/**
 * Test accounts behind the one-click buttons on the staff login page. The sign-in
 * action creates them on first use (see demoSignInAction); `npm run db:demo` does too, with sample data.
 */
export type DemoAccount = {
  role: Extract<UserRole, "owner" | "receptionist">;
  name: string;
  roleLabel: string;
  description: string;
  email: string;
};

const CREDENTIALS = {
  owner: { name: "Propriétaire", email: "owner@aqua.local", password: "OwnerPass-12345" },
  receptionist: {
    name: "Amel Réception",
    email: "reception@aqua.local",
    password: "ReceptionPass-123",
  },
} as const;

/** Server only: includes the password. */
export function getDemoCredentials(role: string) {
  if (role !== "owner" && role !== "receptionist") return null;
  return CREDENTIALS[role];
}

/** What the login page shows: never the password. */
export function listDemoAccounts(): DemoAccount[] {
  return [
    {
      role: "owner",
      name: "Propriétaire",
      roleLabel: "Propriétaire",
      description: "Tout l’espace, équipe et réglages compris.",
      email: CREDENTIALS.owner.email,
    },
    {
      role: "receptionist",
      name: "Réception",
      roleLabel: "Réceptionniste",
      description: "Réservations, billets et chambres.",
      email: CREDENTIALS.receptionist.email,
    },
  ];
}
