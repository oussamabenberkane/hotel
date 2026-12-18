"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ChevronIcon } from "@/components/admin/icons";
import { InlineError } from "@/components/admin/ui";
import { demoSignInAction } from "@/lib/actions/admin/demo-login";
import type { DemoAccount } from "@/lib/demo-accounts";

// Tinted, not solid: the cards stay quiet next to the real form above them.
const TONES: Record<DemoAccount["role"], string> = {
  owner: "bg-[#05283a]/[0.07] text-[var(--a-navy)]",
  admin: "bg-[#0a86ab]/[0.12] text-[#065d78]",
  receptionist: "bg-[#ff6b4a]/[0.14] text-[#b53b1f]",
};

/** One-click sign-in for the test accounts, one row per role. The passwords stay on the server. */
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
    <section aria-labelledby="demo-title" className="mt-7">
      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-[var(--a-line)]" aria-hidden="true" />
        <h2 id="demo-title" className="text-ink-muted text-[0.8125rem] font-medium">
          Ou entrer avec un compte de test
        </h2>
        <span className="h-px flex-1 bg-[var(--a-line)]" aria-hidden="true" />
      </div>

      {error ? (
        <div className="mt-4">
          <InlineError>{error}</InlineError>
        </div>
      ) : null}

      <ul className="mt-4 space-y-2">
        {accounts.map((account) => {
          const busy = pending && active === account.role;
          return (
            <li key={account.role}>
              <button
                type="button"
                onClick={() => signIn(account.role)}
                disabled={pending}
                aria-busy={busy}
                className="group flex w-full cursor-pointer items-center gap-3.5 rounded-xl border border-[var(--a-line)] bg-white/60 px-3.5 py-3 text-left transition duration-150 hover:border-[#b9d3dd] hover:bg-white active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span
                  aria-hidden="true"
                  className={`font-display grid size-9 shrink-0 place-items-center rounded-lg text-[0.9375rem] font-bold ${TONES[account.role]}`}
                >
                  {account.roleLabel.charAt(0)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="font-semibold text-[var(--a-navy)]">{account.roleLabel}</span>
                    <span className="text-ink-muted a-mono hidden truncate text-xs sm:inline">
                      {account.email}
                    </span>
                  </span>
                  <span className="text-ink-muted block text-[0.8125rem] leading-snug">
                    {busy ? "Connexion…" : account.description}
                  </span>
                </span>
                <ChevronIcon className="text-ink-muted size-[1.125rem] shrink-0 transition duration-150 group-hover:translate-x-0.5 group-hover:text-[var(--a-primary)]" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
