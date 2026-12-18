"use client";

import { useId, useState } from "react";
import {
  createReceptionistAction,
  resetPasswordAction,
  setUserActiveAction,
} from "@/lib/actions/admin/users";
import { roleLabel } from "@/lib/admin/labels";
import type { StaffUser } from "@/lib/queries/admin/users";
import { ConfirmDialog } from "./Dialog";
import { SecretReveal } from "./SecretReveal";
import { AField, InlineError, Panel, StatusBadge } from "./ui";
import { useRunner } from "./useRunner";

type Pending = { kind: "deactivate" | "reactivate" | "reset"; user: StaffUser } | null;

export function UsersPanel({
  users,
  currentUserId,
}: {
  users: StaffUser[];
  currentUserId: string;
}) {
  const create = useRunner();
  const action = useRunner();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [secret, setSecret] = useState<{ title: string; intro: string; password: string } | null>(
    null,
  );
  const [pending, setPending] = useState<Pending>(null);
  const nameId = useId();
  const emailId = useId();
  const activeOwners = users.filter((u) => u.role === "owner" && u.isActive).length;

  function confirm() {
    if (!pending) return;
    const { kind, user } = pending;
    if (kind === "reset") {
      action.run(() => resetPasswordAction({ userId: user.id }), {
        onSuccess: (data) => {
          setPending(null);
          setSecret({
            title: "Nouveau mot de passe temporaire",
            intro: `Transmettez ce mot de passe à ${user.name}. Ses sessions ouvertes ont été fermées.`,
            password: data.password,
          });
        },
      });
    } else {
      action.run(() => setUserActiveAction({ userId: user.id, isActive: kind === "reactivate" }), {
        success:
          kind === "reactivate"
            ? `${user.name} peut se reconnecter.`
            : `${user.name} est désactivé.`,
        onSuccess: () => setPending(null),
      });
    }
  }

  const copy = {
    deactivate: { title: "Désactiver ce compte ?", confirm: "Désactiver", danger: true },
    reactivate: { title: "Réactiver ce compte ?", confirm: "Réactiver", danger: false },
    reset: {
      title: "Générer un nouveau mot de passe ?",
      confirm: "Générer le mot de passe",
      danger: true,
    },
  } as const;

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <Panel title="Comptes" flush>
        <div className="overflow-x-auto">
          <table className="a-table">
            <thead>
              <tr>
                <th scope="col">Nom</th>
                <th scope="col">Rôle</th>
                <th scope="col">Statut</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const lastOwner = u.role === "owner" && u.isActive && activeOwners <= 1;
                return (
                  <tr key={u.id}>
                    <td>
                      <span className="text-accent-800 block font-semibold">
                        {u.name}
                        {u.id === currentUserId ? (
                          <span className="text-ink-muted font-normal"> (vous)</span>
                        ) : null}
                      </span>
                      <span className="text-ink-muted block text-sm">{u.email}</span>
                    </td>
                    <td>{roleLabel[u.role]}</td>
                    <td>
                      <StatusBadge tone={u.isActive ? "green" : "slate"}>
                        {u.isActive ? "Actif" : "Désactivé"}
                      </StatusBadge>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1.5">
                        {u.role === "receptionist" ? (
                          <button
                            type="button"
                            className="a-btn a-btn-secondary a-btn-sm"
                            onClick={() => setPending({ kind: "reset", user: u })}
                          >
                            Nouveau mot de passe
                          </button>
                        ) : null}
                        {u.isActive ? (
                          lastOwner || u.id === currentUserId ? (
                            <span className="text-ink-muted self-center text-[0.8125rem]">
                              {lastOwner ? "Dernier propriétaire actif" : "Votre compte"}
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="a-btn a-btn-danger a-btn-sm"
                              onClick={() => setPending({ kind: "deactivate", user: u })}
                            >
                              Désactiver
                            </button>
                          )
                        ) : (
                          <button
                            type="button"
                            className="a-btn a-btn-secondary a-btn-sm"
                            onClick={() => setPending({ kind: "reactivate", user: u })}
                          >
                            Réactiver
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel
        title="Ajouter un réceptionniste"
        description="Un mot de passe temporaire est généré et affiché une seule fois."
      >
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            create.run(() => createReceptionistAction({ name, email }), {
              onSuccess: (data) => {
                setSecret({
                  title: "Compte créé",
                  intro: `Transmettez à ${name.trim()} son e-mail (${data.email}) et ce mot de passe temporaire. Il peut le changer dans « Mon compte ».`,
                  password: data.password,
                });
                setName("");
                setEmail("");
              },
            });
          }}
          className="grid gap-4"
        >
          <AField id={nameId} label="Nom">
            <input
              id={nameId}
              className="a-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="off"
            />
          </AField>
          <AField id={emailId} label="E-mail de connexion">
            <input
              id={emailId}
              type="email"
              className="a-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="off"
            />
          </AField>
          {create.error ? <InlineError>{create.error}</InlineError> : null}
          <div>
            <button
              type="submit"
              className="a-btn a-btn-primary"
              disabled={create.pending || name.trim().length < 2 || !email.includes("@")}
            >
              {create.pending ? "Création…" : "Créer le compte"}
            </button>
          </div>
        </form>
      </Panel>

      <ConfirmDialog
        open={pending !== null}
        title={pending ? copy[pending.kind].title : ""}
        description={
          pending?.kind === "reset"
            ? `L’ancien mot de passe de ${pending.user.name} cesse de fonctionner et ses sessions sont fermées.`
            : pending?.kind === "deactivate"
              ? `${pending.user.name} ne pourra plus se connecter et sera déconnecté tout de suite. Le compte n’est pas supprimé.`
              : pending
                ? `${pending.user.name} pourra de nouveau se connecter avec son mot de passe.`
                : undefined
        }
        confirmLabel={pending ? copy[pending.kind].confirm : ""}
        danger={pending ? copy[pending.kind].danger : false}
        pending={action.pending}
        error={action.error}
        onConfirm={confirm}
        onClose={() => {
          setPending(null);
          action.setError(null);
        }}
      />
      <SecretReveal
        title={secret?.title ?? ""}
        intro={secret?.intro ?? ""}
        secret={secret?.password ?? null}
        onClose={() => setSecret(null)}
      />
    </div>
  );
}
