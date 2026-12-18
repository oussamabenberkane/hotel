"use client";

import { InlineError } from "@/components/admin/ui";

export default function AdminError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg py-16">
      <h1 className="font-display text-accent-800 text-2xl font-medium">
        Cette page n’a pas pu se charger
      </h1>
      <div className="mt-4">
        <InlineError>
          Une erreur est survenue en lisant les données. Vos modifications précédentes sont
          enregistrées.
        </InlineError>
      </div>
      <button type="button" className="a-btn a-btn-primary mt-5" onClick={reset}>
        Réessayer
      </button>
    </div>
  );
}
