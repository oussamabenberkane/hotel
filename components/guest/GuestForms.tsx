"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import { guestCopy } from "@/content/guest";
import {
  cancelStayAction,
  cancelTicketAction,
  lookupAction,
  sendNoteAction,
  type LookupState,
} from "@/lib/actions/guest";
import { GUEST_NOTE_MAX } from "@/lib/domain/guest-rules";
import { ConfirmSheet } from "./ConfirmSheet";

const lookup = guestCopy.lookup;

/** /sejour: reference + e-mail or phone. A mismatch always shows the same message. */
export function LookupForm() {
  const [state, action, pending] = useActionState<LookupState, FormData>(lookupAction, {});
  const err = state.fieldErrors ?? {};
  return (
    <form action={action} noValidate aria-busy={pending} className="grid gap-4">
      {state.error ? (
        <p
          role="alert"
          className="border border-[#b42318]/30 bg-[#fef3f2] px-4 py-3 font-medium text-[#912018]"
        >
          {state.error}
        </p>
      ) : null}
      <div>
        <label htmlFor="g-reference" className="text-accent-800 mb-1 block text-sm font-semibold">
          {lookup.reference}
        </label>
        <input
          id="g-reference"
          name="reference"
          className="field uppercase"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder={lookup.referencePlaceholder}
          aria-invalid={err.reference ? true : undefined}
          aria-describedby={err.reference ? "g-reference-error" : "g-reference-hint"}
        />
        {err.reference ? (
          <p id="g-reference-error" className="mt-1 text-sm font-medium text-[#b42318]">
            {err.reference}
          </p>
        ) : (
          <p id="g-reference-hint" className="text-ink-muted mt-1 text-sm">
            {lookup.hint}
          </p>
        )}
      </div>
      <div>
        <label htmlFor="g-contact" className="text-accent-800 mb-1 block text-sm font-semibold">
          {lookup.contact}
        </label>
        <input
          id="g-contact"
          name="contact"
          className="field"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder={lookup.contactPlaceholder}
          aria-invalid={err.contact ? true : undefined}
          aria-describedby={err.contact ? "g-contact-error" : undefined}
        />
        {err.contact ? (
          <p id="g-contact-error" className="mt-1 text-sm font-medium text-[#b42318]">
            {err.contact}
          </p>
        ) : null}
      </div>
      <button
        type="submit"
        disabled={pending}
        className="text-accent-900 min-h-14 cursor-pointer bg-lime-400 px-6 py-4 text-base font-semibold hover:bg-lime-300 disabled:opacity-60"
      >
        {pending ? lookup.submitting : lookup.submit}
      </button>
    </form>
  );
}

/** Cancel with a confirmation dialog. `kind` picks the stay or the day-pass action and wording. */
export function CancelAction({ token, kind }: { token: string; kind: "stay" | "ticket" }) {
  const router = useRouter();
  const copy = kind === "stay" ? guestCopy.stay : guestCopy.ticket;
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function confirm() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await (kind === "stay"
          ? cancelStayAction(token)
          : cancelTicketAction(token));
        if (result.ok) {
          setOpen(false);
          router.refresh();
        } else {
          setOpen(false);
          setError(result.message);
        }
      } catch {
        setOpen(false);
        setError(guestCopy.generic);
      }
    });
  }

  return (
    <div>
      <h2 className="font-display text-accent-800 text-xl font-medium">{copy.cancelTitle}</h2>
      <p className="text-ink-muted mt-1">{copy.cancelBody}</p>
      {error ? (
        <p
          role="alert"
          className="mt-3 border border-[#b42318]/30 bg-[#fef3f2] px-4 py-3 font-medium text-[#912018]"
        >
          {error}
        </p>
      ) : null}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-4 min-h-12 w-full cursor-pointer border-[1.5px] border-[#b42318] px-5 py-3 font-semibold text-[#b42318] hover:bg-[#fef3f2]"
      >
        {copy.cancelButton}
      </button>
      <ConfirmSheet
        open={open}
        title={copy.cancelConfirmTitle}
        confirmLabel={pending ? "…" : guestCopy.stay.cancelConfirm}
        cancelLabel={guestCopy.stay.cancelKeep}
        busy={pending}
        onConfirm={confirm}
        onCancel={() => setOpen(false)}
      >
        <p>{copy.cancelConfirmBody}</p>
      </ConfirmSheet>
    </div>
  );
}

/** "Message to the hotel": stored as a note staff see in the reservation. */
export function NoteForm({ token }: { token: string }) {
  const router = useRouter();
  const copy = guestCopy.stay;
  const [text, setText] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setStatus(null);
    if (!text.trim()) {
      setStatus({ ok: false, message: "Écrivez votre message." });
      return;
    }
    startTransition(async () => {
      try {
        const result = await sendNoteAction(token, text);
        setStatus(result);
        if (result.ok) {
          setText("");
          router.refresh();
        }
      } catch {
        setStatus({ ok: false, message: guestCopy.generic });
      }
    });
  }

  return (
    <form onSubmit={submit} noValidate aria-busy={pending}>
      <label htmlFor="g-note" className="text-accent-800 mb-1 block text-sm font-semibold">
        {copy.messageLabel}
      </label>
      <textarea
        id="g-note"
        rows={3}
        maxLength={GUEST_NOTE_MAX}
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="field resize-none"
        aria-describedby="g-note-count"
      />
      <p id="g-note-count" className="text-ink-muted mt-1 text-right text-sm tabular-nums">
        {text.length} / {GUEST_NOTE_MAX}
      </p>
      <div aria-live="polite">
        {status ? (
          <p
            role={status.ok ? "status" : "alert"}
            className={`mt-2 px-4 py-3 font-medium ${status.ok ? "bg-primary-50 text-primary-800" : "border border-[#b42318]/30 bg-[#fef3f2] text-[#912018]"}`}
          >
            {status.message}
          </p>
        ) : null}
      </div>
      <button
        type="submit"
        disabled={pending}
        className="bg-accent-800 hover:bg-accent-700 mt-3 min-h-12 w-full cursor-pointer px-5 py-3 font-semibold text-white disabled:opacity-60"
      >
        {pending ? copy.messageSending : copy.messageSend}
      </button>
    </form>
  );
}
