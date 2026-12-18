import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { AdminBrand } from "@/components/admin/Brand";
import { hero, site } from "@/content/site";
import { listDemoAccounts } from "@/lib/demo-accounts";
import { getSessionUser } from "@/lib/session";
import { DemoAccounts } from "./DemoAccounts";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Connexion" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getSessionUser()) redirect("/admin");
  return (
    <div className="grid min-h-svh lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* The hotel itself is the one big visual: the same photo guests see on the public site. */}
      <section className="relative hidden overflow-hidden bg-[var(--a-navy-deep)] text-white lg:block">
        <Image
          src={hero.image}
          alt=""
          fill
          priority
          sizes="52vw"
          className="object-cover object-[50%_60%]"
        />
        <div className="a-auth-veil absolute inset-0" aria-hidden="true" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <AdminBrand />
          <div className="max-w-md">
            <p className="font-display text-[2.5rem] leading-[1.1] font-bold tracking-[-0.025em]">
              Les arrivées, les chambres et le parc, au même endroit.
            </p>
            <p className="mt-4 text-[0.9375rem] text-white/75">
              {site.contact.locality}, côte de {site.contact.region}
            </p>
          </div>
        </div>
      </section>

      <main className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <AdminBrand tone="dark" />
          </div>
          <h1 className="font-display text-accent-800 text-[1.75rem] leading-tight font-bold tracking-[-0.02em]">
            Connexion à l’espace équipe
          </h1>
          <p className="text-ink-muted mt-2">
            Entrez l’adresse e-mail et le mot de passe de votre compte.
          </p>
          <LoginForm />
          <DemoAccounts accounts={listDemoAccounts()} />
          <p className="text-ink-muted mt-6 text-center text-sm">
            Accès réservé à l’équipe de {site.name}.
          </p>
        </div>
      </main>
    </div>
  );
}
