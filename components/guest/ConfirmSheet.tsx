"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

/** Confirmation dialog on the native <dialog> (focus trap, Escape). Sits at the bottom on phones. */
export function ConfirmSheet({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel,
  busy,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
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
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      onClick={(event) => {
        if (event.target === ref.current && !busy) onCancel();
      }}
      className="backdrop:bg-abyss-950/70 m-0 mt-auto w-full max-w-none bg-transparent p-0 sm:m-auto sm:max-w-md"
    >
      {open ? (
        <div className="bg-white px-5 pt-6 pb-6 shadow-[0_-12px_40px_-8px_rgb(4_18_31/0.4)]">
          <h2 id={titleId} className="font-display text-accent-800 text-2xl font-medium">
            {title}
          </h2>
          <div className="text-ink-muted mt-2">{children}</div>
          <div className="mt-6 grid gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={onConfirm}
              className="min-h-12 cursor-pointer bg-[#b42318] px-5 py-3 font-semibold text-white disabled:opacity-60"
            >
              {confirmLabel}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="border-accent-800 text-accent-800 min-h-12 cursor-pointer border-[1.5px] px-5 py-3 font-semibold disabled:opacity-60"
            >
              {cancelLabel}
            </button>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
