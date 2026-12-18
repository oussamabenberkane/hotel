import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Connexion" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getSessionUser()) redirect("/admin");
  return (
    <main className="mx-auto grid min-h-svh max-w-md content-center px-5 py-12">
      <h1 className="font-display text-accent-800 text-3xl font-medium">Espace équipe</h1>
      <p className="text-ink-muted mt-2">Connectez-vous pour gérer les réservations.</p>
      <LoginForm />
    </main>
  );
}
