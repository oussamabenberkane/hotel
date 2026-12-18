import Link from "next/link";

export default function AdminNotFound() {
  return (
    <div className="mx-auto max-w-lg py-16">
      <h1 className="font-display text-accent-800 text-2xl font-medium">Page introuvable</h1>
      <p className="text-ink-muted mt-2">
        Cette adresse n’existe pas dans l’espace équipe, ou l’élément a été déplacé.
      </p>
      <Link href="/admin" className="a-btn a-btn-primary mt-5">
        Retour au tableau de bord
      </Link>
    </div>
  );
}
