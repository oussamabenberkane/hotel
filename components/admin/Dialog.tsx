"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { InlineError } from "./ui";

/** Modal built on the native <dialog>: focus trap, Escape and backdrop come from the browser. */
export function Dialog({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      if (typeof el.showModal === "function") el.showModal();
      else el.setAttribute("open", "");
    }
    if (!open && el.open) {
      if (typeof el.close === "function") el.close();
      else el.removeAttribute("open");
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="a-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      {open ? (
        <div className="bg-white p-6">
          <h2 id={titleId} className="font-display text-accent-800 text-xl font-medium">
            {title}
          </h2>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}

type ConfirmProps = {
  open: boolean;
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  pending?: boolean;
  error?: string | null;
  /** Shows a textarea; its text is passed to onConfirm. */
  noteLabel?: string;
  noteRequired?: boolean;
  onConfirm: (note: string) => void;
  onClose: () => void;
};

/**
 * Confirmation for an action that cannot be undone. The error from the server stays
 * in the dialog (a conflict is explained where the decision was taken).
 */
export function ConfirmDialog(props: ConfirmProps) {
  return (
    <Dialog open={props.open} title={props.title} onClose={props.onClose}>
      <ConfirmBody {...props} />
    </Dialog>
  );
}

// Mounted only while the dialog is open, so the note starts empty every time.
function ConfirmBody({
  description,
  confirmLabel,
  danger = false,
  pending = false,
  error,
  noteLabel,
  noteRequired = false,
  onConfirm,
  onClose,
}: ConfirmProps) {
  const [note, setNote] = useState("");
  const noteId = useId();
  const missing = noteRequired && note.trim() === "";
  return (
    <>
      {description ? (
        <div className="text-ink-muted mt-2 text-[0.9375rem]">{description}</div>
      ) : null}
      {noteLabel ? (
        <div className="mt-4">
          <label htmlFor={noteId} className="text-accent-800 mb-1 block text-sm font-semibold">
            {noteLabel}
          </label>
          <textarea
            id={noteId}
            className="a-input"
            value={note}
            maxLength={1000}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
      ) : null}
      {error ? (
        <div className="mt-4">
          <InlineError>{error}</InlineError>
        </div>
      ) : null}
      <div className="mt-6 flex justify-end gap-2">
        <button
          type="button"
          className="a-btn a-btn-secondary"
          onClick={onClose}
          disabled={pending}
        >
          Retour
        </button>
        <button
          type="button"
          className={`a-btn ${danger ? "a-btn-danger-solid" : "a-btn-primary"}`}
          onClick={() => onConfirm(note.trim())}
          disabled={pending || missing}
        >
          {pending ? "En cours…" : confirmLabel}
        </button>
      </div>
    </>
  );
}
