import { redirect } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { requireRole } from "@/lib/authz";
import { getAuth } from "@/lib/auth";
import { headers } from "next/headers";

async function signOut() {
  "use server";
  await requireRole("owner", "receptionist");
  await getAuth().api.signOut({ headers: await headers() });
  redirect("/admin/login");
}

export default async function AdminHome() {
  const user = await requireRole("owner", "receptionist");
  return (
    <main className="mx-auto max-w-3xl px-5 py-16">
      <h1 className="font-display text-accent-800 text-3xl font-medium">Prompt 03</h1>
      <p className="text-ink-muted mt-2">
        L’interface d’administration arrive ici. Connecté : {user.email} ({user.role}).
      </p>
      <form action={signOut} className="mt-8">
        <Button type="submit" variant="secondary">
          Se déconnecter
        </Button>
      </form>
    </main>
  );
}
