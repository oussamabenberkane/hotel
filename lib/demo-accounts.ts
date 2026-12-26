/**
 * Test account behind the one-click button on the login page: the owner, the only role. The sign-in
 * action creates it on first use (see demoSignInAction); `npm run db:demo` does too, with sample data.
 * Anyone who can open the login page can use it: remove the button before the app holds real data.
 */
export type DemoAccount = { name: string; description: string; email: string };

const CREDENTIALS = {
  name: "Propriétaire",
  email: "owner@aqua.local",
  password: "OwnerPass-12345",
} as const;

/** Server only: includes the password. */
export function getDemoCredentials() {
  return CREDENTIALS;
}

/** What the login page shows: never the password. */
export function getDemoAccount(): DemoAccount {
  return {
    name: CREDENTIALS.name,
    description: "Tout l’espace : hôtel, finances et centre IA.",
    email: CREDENTIALS.email,
  };
}
