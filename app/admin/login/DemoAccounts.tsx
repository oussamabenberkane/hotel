"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { InlineError } from "@/components/admin/ui";
import { demoSignInAction } from "@/lib/actions/admin/demo-login";
import type { DemoAccount } from "@/lib/demo-accounts";

/**
 * One-click sign-in for the test accounts, one card per role. Only rendered when the server
 * lists accounts (development, or DEMO_LOGIN=true): the passwords never reach the browser.
 */
export function DemoAccounts({ accounts }: { accounts: DemoAccount[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<DemoAccount["role"] | null>(null);
  const [pending, startTransition] = useTransition();

  if (accounts.length === 0) return null;

  function signIn(role: DemoAccount["role"]) {
    setError(null);
    setActive(role);
    startTransition(async () => {
      const result = await demoSignInAction(role);
      if (!result.ok) {
        setError(result.message);
        setActive(null);
        return;
      }
      router.replace("/admin");
      router.refresh();
    });
  }

  return (
    <section aria-labelledby="demo-title" className="mt-8">
      <div className="flex items-center gap-3">
        <span
          className="h-px flex-1 border-t border-dashed border-[var(--a-field)]"
          aria-hidden="true"
        />
        <h2 id="demo-title" className="text-ink-muted text-sm font-semibold">
          Comptes de test
        </h2>
        <span
          className="h-px flex-1 border-t border-dashed border-[var(--a-field)]"
          aria-hidden="true"
        />
      </div>
      <p className="text-ink-muted mt-2 text-center text-[0.8125rem]">
        Réservé aux environnements de test. Un clic ouvre la session du rôle choisi.
      </p>

      {error ? (
        <div className="mt-4">
          <InlineError>{error}</InlineError>
        </div>
      ) : null}

      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {accounts.map((account) => {
          const owner = account.role === "owner";
          const busy = pending && active === account.role;
          return (
            <li key={account.role}>
              <button
                type="button"
                onClick={() => signIn(account.role)}
                disabled={pending}
                aria-busy={busy}
                className="group flex h-full w-full cursor-pointer flex-col items-start gap-3 rounded-2xl border border-[var(--a-line)] bg-white p-4 text-left transition duration-150 hover:border-[var(--a-primary)] hover:shadow-[var(--a-shadow)] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="flex w-full items-center gap-3">
                  <span
                    aria-hidden="true"
                    className={`font-display grid size-10 shrink-0 place-items-center rounded-xl text-base font-bold text-white ${
                      owner ? "bg-[var(--a-navy)]" : "bg-[var(--a-coral)]"
                    }`}
                  >
                    {account.name.charAt(0)}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold text-[var(--a-navy)]">
                      {busy
                        ? "Connexion…"
                        : `Entrer en tant que ${account.roleLabel.toLowerCase()}`}
                    </span>
                    <span className="text-ink-muted a-mono block truncate text-xs">
                      {account.email}
                    </span>
                  </span>
                </span>
                <span className="text-ink-muted text-[0.8125rem] leading-snug">
                  {account.description}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
