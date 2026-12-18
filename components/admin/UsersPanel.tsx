"use client";

import { useId, useState } from "react";
import {
  createStaffAction,
  resetPasswordAction,
  setUserActiveAction,
} from "@/lib/actions/admin/users";
import { roleLabel } from "@/lib/admin/labels";
import type { StaffUser } from "@/lib/queries/admin/users";
import { ConfirmDialog } from "./Dialog";
import { SecretReveal } from "./SecretReveal";
import { AField, InlineError, Panel, StatusBadge } from "./ui";
import { useRunner } from "./useRunner";

type AssignableRole = "admin" | "receptionist";

const ROLE_CHOICES: {
  value: AssignableRole;
  title: string;
  summary: string;
  can: string[];
  cannot: string;
}[] = [
  {
    value: "receptionist",
    title: "Réceptionniste",
    summary: "Le travail au comptoir, jour après jour.",
    can: ["Réservations et billets du parc", "État des chambres"],
    cannot: "Pas d’accès aux réglages ni aux tarifs.",
  },
  {
    value: "admin",
    title: "Administrateur",
    summary: "Gère l’hôtel au quotidien.",
    can: ["Tout ce que fait la réception", "Types, chambres et réglages"],
    cannot: "Ne modifie ni les tarifs ni l’équipe.",
  },
];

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
  const [role, setRole] = useState<AssignableRole>("receptionist");
  const [secret, setSecret] = useState<{ title: string; intro: string; password: string } | null>(
    null,
  );
  const [pending, setPending] = useState<Pending>(null);
  const nameId = useId();
  const emailId = useId();
  const roleName = useId();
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
                    <td>
                      <StatusBadge
                        tone={u.role === "owner" ? "blue" : u.role === "admin" ? "teal" : "slate"}
                      >
                        {roleLabel[u.role]}
                      </StatusBadge>
                    </td>
                    <td>
                      <StatusBadge tone={u.isActive ? "green" : "slate"}>
                        {u.isActive ? "Actif" : "Désactivé"}
                      </StatusBadge>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1.5">
                        {u.role !== "owner" ? (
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
        title="Ajouter un membre"
        description="Choisissez son rôle. Un mot de passe temporaire est généré et affiché une seule fois."
      >
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            create.run(() => createStaffAction({ name, email, role }), {
              onSuccess: (data) => {
                setSecret({
                  title: "Compte créé",
                  intro: `Transmettez à ${name.trim()} son e-mail (${data.email}) et ce mot de passe temporaire. Il peut le changer dans « Mon compte ».`,
                  password: data.password,
                });
                setName("");
                setEmail("");
                setRole("receptionist");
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
          <fieldset className="grid gap-2">
            <legend className="text-accent-800 mb-1 text-sm font-semibold">Rôle</legend>
            {ROLE_CHOICES.map((choice) => {
              const checked = role === choice.value;
              return (
                <label
                  key={choice.value}
                  className={`relative block cursor-pointer rounded-xl border p-3.5 transition duration-150 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--a-primary)] ${
                    checked
                      ? "border-[var(--a-primary)] bg-[#f1f9fc] shadow-[var(--a-shadow)]"
                      : "border-[var(--a-line)] bg-white hover:border-[var(--a-field)]"
                  }`}
                >
                  <input
                    type="radio"
                    name={roleName}
                    value={choice.value}
                    checked={checked}
                    onChange={() => setRole(choice.value)}
                    className="sr-only"
                  />
                  <span className="flex items-center justify-between gap-3">
                    <span className="text-accent-800 font-semibold">{choice.title}</span>
                    <span
                      aria-hidden="true"
                      className={`grid size-4 shrink-0 place-items-center rounded-full border ${
                        checked ? "border-[var(--a-primary)]" : "border-[var(--a-field)]"
                      }`}
                    >
                      {checked ? (
                        <span className="size-2 rounded-full bg-[var(--a-primary)]" />
                      ) : null}
                    </span>
                  </span>
                  <span className="text-ink-muted mt-0.5 block text-[0.8125rem]">
                    {choice.summary}
                  </span>
                  <ul className="mt-2 grid gap-0.5 text-[0.8125rem]">
                    {choice.can.map((item) => (
                      <li key={item} className="flex gap-2">
                        <span aria-hidden="true" className="text-[var(--a-primary)]">
                          ✓
                        </span>
                        {item}
                      </li>
                    ))}
                    <li className="text-ink-muted flex gap-2">
                      <span aria-hidden="true">–</span>
                      {choice.cannot}
                    </li>
                  </ul>
                </label>
              );
            })}
          </fieldset>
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
