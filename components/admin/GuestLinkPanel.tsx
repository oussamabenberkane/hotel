"use client";

import { useState } from "react";
import { CopyButton } from "@/components/ui/CopyButton";
import { ensureGuestLinkAction, regenerateGuestLinkAction } from "@/lib/actions/admin/guest";
import { ConfirmDialog } from "./Dialog";
import { InlineError } from "./ui";
import { useRunner } from "./useRunner";

/**
 * Staff: the guest's access link. Copy it, or hand it over by SMS / WhatsApp when the guest has
 * no e-mail. "Nouveau lien" revokes the old one.
 */
export function GuestLinkPanel({
  kind,
  id,
  initialUrl,
  phone,
  guestName,
  canHandle,
}: {
  kind: "reservation" | "day_pass";
  id: string;
  initialUrl: string | null;
  phone: string;
  guestName: string;
  canHandle: boolean;
}) {
  const runner = useRunner();
  const [url, setUrl] = useState(initialUrl);
  const [confirm, setConfirm] = useState(false);

  const digits = phone.replace(/[^\d+]/g, "");
  // Algerian numbers: 0555… -> 213555… for wa.me.
  const international = digits.startsWith("+")
    ? digits.slice(1)
    : digits.startsWith("00")
      ? digits.slice(2)
      : digits.startsWith("0")
        ? `213${digits.slice(1)}`
        : digits;
  const message = url
    ? kind === "reservation"
      ? `Bonjour ${guestName}, voici le lien pour suivre votre réservation : ${url}`
      : `Bonjour ${guestName}, voici votre billet pour le parc : ${url}`
    : "";

  function create(regenerate: boolean) {
    const action = regenerate ? regenerateGuestLinkAction : ensureGuestLinkAction;
    runner.run(() => action({ kind, id }), {
      success: regenerate ? "Nouveau lien créé. L’ancien ne fonctionne plus." : "Lien créé.",
      onSuccess: (data) => setUrl(data.url),
      refresh: false,
    });
  }

  return (
    <div>
      {url ? (
        <>
          <input
            readOnly
            aria-label="Lien client"
            value={url}
            onFocus={(e) => e.currentTarget.select()}
            className="a-input a-mono text-[0.8125rem]"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <CopyButton text={url} className="a-btn a-btn-primary a-btn-sm" />
            <a
              className="a-btn a-btn-secondary a-btn-sm"
              href={`https://wa.me/${international}?text=${encodeURIComponent(message)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              WhatsApp
            </a>
            <a
              className="a-btn a-btn-secondary a-btn-sm"
              href={`sms:${digits}?&body=${encodeURIComponent(message)}`}
            >
              SMS
            </a>
            {canHandle ? (
              <button
                type="button"
                className="a-btn a-btn-quiet a-btn-sm"
                onClick={() => setConfirm(true)}
                disabled={runner.pending}
              >
                Nouveau lien
              </button>
            ) : null}
          </div>
          <p className="text-ink-muted mt-3 text-sm">
            Le client y suit sa demande, écrit à l’hôtel et peut annuler. Quiconque a ce lien y a
            accès : ne le publiez pas.
          </p>
        </>
      ) : (
        <>
          <p className="text-ink-muted text-sm">Cette fiche n’a pas encore de lien client.</p>
          {canHandle ? (
            <button
              type="button"
              className="a-btn a-btn-primary a-btn-sm mt-3"
              onClick={() => create(false)}
              disabled={runner.pending}
            >
              Créer le lien
            </button>
          ) : null}
        </>
      )}
      {runner.error ? <InlineError>{runner.error}</InlineError> : null}
      <ConfirmDialog
        open={confirm}
        title="Créer un nouveau lien ?"
        description="L’ancien lien (déjà envoyé au client) cessera de fonctionner."
        confirmLabel="Créer un nouveau lien"
        pending={runner.pending}
        onClose={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          create(true);
        }}
      />
    </div>
  );
}
