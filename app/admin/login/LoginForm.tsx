"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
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
      className="shadow-float mt-8 bg-white p-6"
    >
      {error ? (
        <div
          role="alert"
          className="mb-4 border border-[#b42318]/30 bg-[#fef3f2] px-4 py-2.5 text-[0.9375rem] font-medium text-[#912018]"
        >
          {error}
        </div>
      ) : null}
      <div className="space-y-4">
        <Field id="admin-email" label="E-mail">
          <input
            id="admin-email"
            name="email"
            type="email"
            autoComplete="username"
            className="field"
            required
          />
        </Field>
        <Field id="admin-password" label="Mot de passe">
          <input
            id="admin-password"
            name="password"
            type="password"
            autoComplete="current-password"
            className="field"
            required
          />
        </Field>
      </div>
      <Button type="submit" size="lg" disabled={pending} className="mt-6 w-full">
        {pending ? "Connexion…" : "Se connecter"}
      </Button>
    </form>
  );
}
