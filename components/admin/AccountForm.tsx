"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { changePasswordAction } from "@/lib/actions/admin/account";
import { MIN_PASSWORD_LENGTH } from "@/lib/domain/password-rules";
import { useToast } from "./Toast";
import { AField, InlineError } from "./ui";

/**
 * Change your own password. Other sessions are signed out. With `forced` (temporary password) the
 * form is the only thing the account can reach: once saved, the user continues to /admin.
 */
export function AccountForm({ forced = false }: { forced?: boolean }) {
  const toast = useToast();
  const router = useRouter();
  const uid = useId();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const tooShort = next.length > 0 && next.length < MIN_PASSWORD_LENGTH;
  const mismatch = confirm.length > 0 && confirm !== next;

  return (
    <form
      noValidate
      className="grid max-w-md gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!current || next.length < MIN_PASSWORD_LENGTH || next !== confirm) return;
        setError(null);
        start(async () => {
          const result = await changePasswordAction({
            currentPassword: current,
            newPassword: next,
          });
          if (!result.ok) {
            setError(result.message);
            return;
          }
          setCurrent("");
          setNext("");
          setConfirm("");
          if (forced) {
            router.replace("/admin");
            router.refresh();
            return;
          }
          toast.success("Mot de passe changé.");
        });
      }}
    >
      <AField id={`${uid}-c`} label="Mot de passe actuel">
        <input
          id={`${uid}-c`}
          type="password"
          autoComplete="current-password"
          className="a-input"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
        />
      </AField>
      <AField
        id={`${uid}-n`}
        label="Nouveau mot de passe"
        hint={`Au moins ${MIN_PASSWORD_LENGTH} caractères.`}
        error={tooShort ? `Au moins ${MIN_PASSWORD_LENGTH} caractères.` : undefined}
      >
        <input
          id={`${uid}-n`}
          type="password"
          autoComplete="new-password"
          className="a-input"
          value={next}
          onChange={(e) => setNext(e.target.value)}
        />
      </AField>
      <AField
        id={`${uid}-k`}
        label="Confirmer le nouveau mot de passe"
        error={mismatch ? "Les deux mots de passe sont différents." : undefined}
      >
        <input
          id={`${uid}-k`}
          type="password"
          autoComplete="new-password"
          className="a-input"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
      </AField>
      {error ? <InlineError>{error}</InlineError> : null}
      <div>
        <button
          type="submit"
          className="a-btn a-btn-primary"
          disabled={pending || !current || next.length < MIN_PASSWORD_LENGTH || next !== confirm}
        >
          {pending ? "Enregistrement…" : "Changer le mot de passe"}
        </button>
      </div>
    </form>
  );
}
