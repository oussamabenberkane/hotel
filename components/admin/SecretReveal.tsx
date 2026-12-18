"use client";

import { useState } from "react";
import { Dialog } from "./Dialog";

/** Shows a generated password exactly once, with a copy button. Closing it discards it for good. */
export function SecretReveal({
  title,
  intro,
  secret,
  onClose,
}: {
  title: string;
  intro: string;
  secret: string | null;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <Dialog open={secret !== null} title={title} onClose={() => undefined}>
      <p className="text-ink-muted mt-2">{intro}</p>
      <p
        className="mt-4 rounded-[3px] border border-[#b9ccd1] bg-[#f6fafa] px-4 py-3 text-center font-mono text-xl font-semibold tracking-wide select-all"
        data-testid="temporary-password"
      >
        {secret}
      </p>
      <p className="mt-3 text-sm font-medium text-[#6b4300]">
        Ce mot de passe ne sera plus affiché. Notez-le ou copiez-le avant de fermer.
      </p>
      <div className="mt-5 flex justify-end gap-2">
        <button
          type="button"
          className="a-btn a-btn-secondary"
          onClick={async () => {
            if (secret) {
              try {
                await navigator.clipboard.writeText(secret);
                setCopied(true);
              } catch {
                setCopied(false);
              }
            }
          }}
        >
          {copied ? "Copié" : "Copier"}
        </button>
        <button
          type="button"
          className="a-btn a-btn-primary"
          onClick={() => {
            setCopied(false);
            onClose();
          }}
        >
          J’ai noté le mot de passe
        </button>
      </div>
    </Dialog>
  );
}
