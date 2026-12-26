import Link from "next/link";

export const metadata = { title: "Accès réservé" };

export default function AccessDenied() {
  return (
    <div className="mx-auto max-w-lg py-16">
      <h1 className="font-display text-accent-800 text-2xl font-medium">Accès réservé</h1>
      <p className="text-ink-muted mt-2">
        Votre compte n’a pas le droit d’ouvrir cette page. Seul le propriétaire se connecte à cet
        espace.
      </p>
      <Link href="/admin" className="a-btn a-btn-primary mt-5">
        Retour au tableau de bord
      </Link>
    </div>
  );
}
