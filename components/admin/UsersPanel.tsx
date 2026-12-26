"use client";

import { useState } from "react";
import { setUserActiveAction } from "@/lib/actions/admin/users";
import { roleLabel } from "@/lib/admin/labels";
import type { StaffUser } from "@/lib/queries/admin/users";
import { ConfirmDialog } from "./Dialog";
import { Panel, StatusBadge } from "./ui";
import { useRunner } from "./useRunner";

/**
 * Who can sign in: the owner only. Former staff accounts are listed as closed (their names stay in
 * the history of reservations) and cannot be opened again.
 */
export function UsersPanel({
  users,
  currentUserId,
}: {
  users: StaffUser[];
  currentUserId: string;
}) {
  const action = useRunner();
  const [pending, setPending] = useState<StaffUser | null>(null);
  const owners = users.filter((u) => u.role === "owner");
  const former = users.filter((u) => u.role !== "owner");
  const activeOwners = owners.filter((u) => u.isActive).length;

  function confirm() {
    if (!pending) return;
    const { id, name, isActive } = pending;
    action.run(() => setUserActiveAction({ userId: id, isActive: !isActive }), {
      success: isActive ? `Le compte de ${name} est désactivé.` : `${name} peut se reconnecter.`,
      onSuccess: () => setPending(null),
    });
  }

  return (
    <Panel
      title="Accès à cet espace"
      description="Seul le propriétaire se connecte. Les employés n’ont pas de compte."
      flush
    >
      <ul className="divide-y divide-[var(--a-line-soft)]">
        {owners.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
            <span>
              <span className="text-accent-800 block font-semibold">
                {u.name}
                {u.id === currentUserId ? (
                  <span className="text-ink-muted font-normal"> (vous)</span>
                ) : null}
              </span>
              <span className="text-ink-muted block text-sm">{u.email}</span>
            </span>
            <span className="flex items-center gap-3">
              <StatusBadge tone={u.isActive ? "green" : "slate"}>
                {u.isActive ? "Actif" : "Désactivé"}
              </StatusBadge>
              {u.isActive && (activeOwners <= 1 || u.id === currentUserId) ? null : (
                <button
                  type="button"
                  className={`a-btn a-btn-sm ${u.isActive ? "a-btn-danger" : "a-btn-secondary"}`}
                  onClick={() => setPending(u)}
                >
                  {u.isActive ? "Désactiver" : "Réactiver"}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      {former.length > 0 ? (
        <details className="border-t border-[var(--a-line-soft)] px-5 py-3.5">
          <summary className="cursor-pointer font-semibold">
            {former.length} ancien{former.length > 1 ? "s" : ""} compte
            {former.length > 1 ? "s" : ""} fermé
            {former.length > 1 ? "s" : ""}
          </summary>
          <p className="text-ink-muted mt-1 text-sm">
            Ces noms restent visibles dans l’historique des réservations.
          </p>
          <ul className="mt-2 grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2">
            {former.map((u) => (
              <li key={u.id} className="flex justify-between gap-3 py-1">
                <span>{u.name}</span>
                <span className="text-ink-muted">{roleLabel[u.role]}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      <ConfirmDialog
        open={pending !== null}
        title={pending?.isActive ? "Désactiver ce compte ?" : "Réactiver ce compte ?"}
        description={
          pending?.isActive
            ? `${pending.name} ne pourra plus se connecter et sera déconnecté tout de suite. Le compte n’est pas supprimé.`
            : `${pending?.name ?? ""} pourra de nouveau se connecter avec son mot de passe.`
        }
        confirmLabel={pending?.isActive ? "Désactiver" : "Réactiver"}
        danger={pending?.isActive}
        pending={action.pending}
        error={action.error}
        onConfirm={confirm}
        onClose={() => {
          setPending(null);
          action.setError(null);
        }}
      />
    </Panel>
  );
}
