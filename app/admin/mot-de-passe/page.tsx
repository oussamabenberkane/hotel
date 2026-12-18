import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccountForm } from "@/components/admin/AccountForm";
import { ToastProvider } from "@/components/admin/Toast";
import { getAuth } from "@/lib/auth";
import { requireSignedIn } from "@/lib/authz";
import { getSessionUser } from "@/lib/session";
import { headers } from "next/headers";
import { AdminBrand } from "@/components/admin/Brand";

export const metadata: Metadata = { title: "Nouveau mot de passe" };
export const dynamic = "force-dynamic";

async function signOut() {
  "use server";
  await requireSignedIn();
  await getAuth().api.signOut({ headers: await headers() });
  redirect("/admin/login");
}

/**
 * Where an account with a temporary password lands (new receptionist, reset, owner recovery).
 * Outside the (protected) group on purpose: no sidebar, nothing else to click. The server-side
 * enforcement is requireRole() (every action and page), this page is just the way out.
 */
export default async function ChangeTemporaryPasswordPage() {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (!user.mustChangePassword) redirect("/admin");
  return (
    <ToastProvider>
      <main className="mx-auto grid min-h-svh max-w-md content-center px-5 py-12">
        <div className="mb-8">
          <AdminBrand tone="dark" />
        </div>
        <h1 className="font-display text-accent-800 text-[1.75rem] leading-tight font-bold tracking-[-0.02em]">
          Choisissez votre mot de passe
        </h1>
        <p className="text-ink-muted mt-2">
          Bonjour {user.name}. Votre mot de passe actuel est temporaire : remplacez-le pour accéder
          à l’espace équipe.
        </p>
        <div className="a-panel a-raised mt-8 p-6 sm:p-7">
          <AccountForm forced />
        </div>
        <form action={signOut} className="mt-4">
          <button type="submit" className="a-btn a-btn-quiet a-btn-sm">
            Se déconnecter
          </button>
        </form>
      </main>
    </ToastProvider>
  );
}
