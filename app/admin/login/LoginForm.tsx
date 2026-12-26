"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AField, InlineError } from "@/components/admin/ui";
import { LockIcon } from "@/components/admin/icons";
import { authClient } from "@/lib/auth-client";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    if (!email || !password) {
      setError("Saisissez votre e-mail et votre mot de passe.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const { error: failure } = await authClient.signIn.email({ email, password });
      if (failure) {
        setError(
          failure.status === 429
            ? "Trop de tentatives. Réessayez dans quelques minutes."
            : failure.status === 403
              ? "Ce compte est désactivé."
              : "E-mail ou mot de passe incorrect.",
        );
        return;
      }
      router.replace("/admin");
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      aria-busy={pending}
      className="a-panel a-raised mt-8 p-6 sm:p-7"
    >
      {error ? (
        <div className="mb-5">
          <InlineError>{error}</InlineError>
        </div>
      ) : null}
      <div className="space-y-5">
        <AField id="admin-email" label="Adresse e-mail">
          <input
            id="admin-email"
            name="email"
            type="email"
            autoComplete="username"
            className="a-input"
            placeholder="prenom.nom@exemple.dz"
            required
          />
        </AField>
        <AField id="admin-password" label="Mot de passe">
          <input
            id="admin-password"
            name="password"
            type="password"
            autoComplete="current-password"
            className="a-input"
            placeholder="••••••••"
            required
          />
        </AField>
      </div>
      <button
        type="submit"
        disabled={pending}
        className="a-btn a-btn-primary mt-6 !min-h-12 w-full"
      >
        <LockIcon className="size-[1.125rem]" />
        {pending ? "Connexion…" : "Se connecter"}
      </button>
    </form>
  );
}
