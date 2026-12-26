"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { InlineError } from "@/components/admin/ui";
import { demoSignInAction } from "@/lib/actions/admin/demo-login";
import type { DemoAccount } from "@/lib/demo-accounts";

/**
 * One-click sign-in with the test owner account. Only rendered when the server offers it
 * (development, or DEMO_LOGIN=true): the password never reaches the browser.
 */
export function DemoSignIn({ account }: { account: DemoAccount | null }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!account) return null;

  function signIn() {
    setError(null);
    startTransition(async () => {
      const result = await demoSignInAction();
      if (!result.ok) {
        setError(result.message);
        return;
      }
      router.replace("/admin");
      router.refresh();
    });
  }

  return (
    <section aria-labelledby="demo-title" className="mt-8">
      <h2 id="demo-title" className="text-ink-muted text-center text-sm font-semibold">
        Compte de test
      </h2>
      {error ? (
        <div className="mt-4">
          <InlineError>{error}</InlineError>
        </div>
      ) : null}
      <button
        type="button"
        onClick={signIn}
        disabled={pending}
        aria-busy={pending}
        className="mt-3 flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-[var(--a-line)] bg-white p-4 text-left transition duration-150 hover:border-[var(--a-primary)] hover:shadow-[var(--a-shadow)] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span
          aria-hidden="true"
          className="font-display grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--a-navy)] text-base font-bold text-white"
        >
          {account.name.charAt(0)}
        </span>
        <span className="min-w-0">
          <span className="block font-semibold text-[var(--a-navy)]">
            {pending ? "Connexion…" : "Entrer en tant que propriétaire"}
          </span>
          <span className="text-ink-muted block text-[0.8125rem]">{account.description}</span>
        </span>
      </button>
    </section>
  );
}
