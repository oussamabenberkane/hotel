"use client";

import { useId, useState } from "react";
import {
  addExpenseAction,
  recordPaymentAction,
  voidExpenseAction,
  voidPaymentAction,
} from "@/lib/actions/admin/finance";
import { expenseCategoryLabel, paymentMethodLabel } from "@/lib/admin/labels";
import type { ExpenseCategory, PaymentMethod } from "@/lib/db/schema";
import { formatDA } from "@/lib/format";
import { ConfirmDialog, Dialog } from "./Dialog";
import { AField, InlineError } from "./ui";
import { useRunner } from "./useRunner";

/** "12 500", "12500" or "12 500 DA" → 12500. NaN when there is no number. */
function parseAmount(raw: string): number {
  const digits = raw.replace(/[^\d]/g, "");
  return digits ? Number(digits) : NaN;
}

export type PaymentTarget = {
  kind: "reservation" | "day_pass";
  id: string;
  /** "AQH-2026-0012 · Karim B." */
  label: string;
  /** What is left to pay; null when the total is not fixed yet. */
  remaining: number | null;
};

export function PaymentButton({
  target,
  today,
  className = "a-btn a-btn-primary a-btn-sm",
  children = "Encaisser",
}: {
  target: PaymentTarget;
  today: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const run = useRunner();
  const [amount, setAmount] = useState(target.remaining ? String(target.remaining) : "");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [paidOn, setPaidOn] = useState(today);
  const [note, setNote] = useState("");
  const ids = { amount: useId(), method: useId(), date: useId(), note: useId() };
  const value = parseAmount(amount);

  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {children}
      </button>
      <Dialog open={open} title="Enregistrer un paiement" onClose={() => setOpen(false)}>
        <p className="text-ink-muted mt-1 text-sm">{target.label}</p>
        <form
          noValidate
          className="mt-4 grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            run.run(
              () =>
                recordPaymentAction({
                  ...(target.kind === "reservation"
                    ? { reservationId: target.id }
                    : { dayPassId: target.id }),
                  amountDzd: value,
                  method,
                  paidOn,
                  note: note.trim() || undefined,
                }),
              {
                success: `${formatDA(value)} encaissés.`,
                onSuccess: () => setOpen(false),
              },
            );
          }}
        >
          <AField
            id={ids.amount}
            label="Montant (DA)"
            hint={
              target.remaining != null
                ? `Reste à payer : ${formatDA(target.remaining)}`
                : "Le total de cette réservation n’est pas encore fixé."
            }
          >
            <input
              id={ids.amount}
              className="a-input tabular-nums"
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              autoComplete="off"
            />
          </AField>
          <div className="grid gap-4 sm:grid-cols-2">
            <AField id={ids.method} label="Moyen de paiement">
              <select
                id={ids.method}
                className="a-input"
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              >
                {(Object.keys(paymentMethodLabel) as PaymentMethod[]).map((m) => (
                  <option key={m} value={m}>
                    {paymentMethodLabel[m]}
                  </option>
                ))}
              </select>
            </AField>
            <AField id={ids.date} label="Date de réception">
              <input
                id={ids.date}
                type="date"
                className="a-input"
                value={paidOn}
                max={today}
                onChange={(e) => setPaidOn(e.target.value)}
              />
            </AField>
          </div>
          <AField id={ids.note} label="Note (facultatif)">
            <input
              id={ids.note}
              className="a-input"
              value={note}
              maxLength={300}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Acompte, solde…"
            />
          </AField>
          {run.error ? <InlineError>{run.error}</InlineError> : null}
          <div className="flex justify-end gap-2">
            <button type="button" className="a-btn a-btn-secondary" onClick={() => setOpen(false)}>
              Annuler
            </button>
            <button
              type="submit"
              className="a-btn a-btn-primary"
              disabled={run.pending || !(value > 0) || !paidOn}
            >
              {run.pending ? "Enregistrement…" : "Enregistrer le paiement"}
            </button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function ExpenseButton({ today }: { today: string }) {
  const [open, setOpen] = useState(false);
  const run = useRunner();
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("supplies");
  const [label, setLabel] = useState("");
  const [spentOn, setSpentOn] = useState(today);
  const [note, setNote] = useState("");
  const ids = { amount: useId(), cat: useId(), label: useId(), date: useId(), note: useId() };
  const value = parseAmount(amount);

  return (
    <>
      <button type="button" className="a-btn a-btn-secondary" onClick={() => setOpen(true)}>
        Ajouter une dépense
      </button>
      <Dialog open={open} title="Ajouter une dépense" onClose={() => setOpen(false)}>
        <form
          noValidate
          className="mt-4 grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            run.run(
              () =>
                addExpenseAction({
                  spentOn,
                  amountDzd: value,
                  category,
                  label,
                  note: note.trim() || undefined,
                }),
              {
                success: "Dépense enregistrée.",
                onSuccess: () => {
                  setOpen(false);
                  setAmount("");
                  setLabel("");
                  setNote("");
                },
              },
            );
          }}
        >
          <AField id={ids.label} label="Pour quoi ?">
            <input
              id={ids.label}
              className="a-input"
              value={label}
              maxLength={120}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Facture d’électricité, linge, réparation…"
              autoComplete="off"
            />
          </AField>
          <div className="grid gap-4 sm:grid-cols-2">
            <AField id={ids.amount} label="Montant (DA)">
              <input
                id={ids.amount}
                className="a-input tabular-nums"
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                autoComplete="off"
              />
            </AField>
            <AField id={ids.date} label="Date">
              <input
                id={ids.date}
                type="date"
                className="a-input"
                value={spentOn}
                max={today}
                onChange={(e) => setSpentOn(e.target.value)}
              />
            </AField>
          </div>
          <AField id={ids.cat} label="Catégorie">
            <select
              id={ids.cat}
              className="a-input"
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
            >
              {(Object.keys(expenseCategoryLabel) as ExpenseCategory[]).map((c) => (
                <option key={c} value={c}>
                  {expenseCategoryLabel[c]}
                </option>
              ))}
            </select>
          </AField>
          <AField id={ids.note} label="Note (facultatif)">
            <input
              id={ids.note}
              className="a-input"
              value={note}
              maxLength={300}
              onChange={(e) => setNote(e.target.value)}
            />
          </AField>
          {run.error ? <InlineError>{run.error}</InlineError> : null}
          <div className="flex justify-end gap-2">
            <button type="button" className="a-btn a-btn-secondary" onClick={() => setOpen(false)}>
              Annuler
            </button>
            <button
              type="submit"
              className="a-btn a-btn-primary"
              disabled={run.pending || !(value > 0) || label.trim().length < 2 || !spentOn}
            >
              {run.pending ? "Enregistrement…" : "Enregistrer la dépense"}
            </button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

/** Voids a payment or an expense. Nothing is deleted: the line stays, struck through. */
export function VoidButton({ kind, id }: { kind: "payment" | "expense"; id: string }) {
  const [open, setOpen] = useState(false);
  const run = useRunner();
  return (
    <>
      <button type="button" className="a-btn a-btn-quiet a-btn-sm" onClick={() => setOpen(true)}>
        Annuler
      </button>
      <ConfirmDialog
        open={open}
        title={kind === "payment" ? "Annuler ce paiement ?" : "Annuler cette dépense ?"}
        description="La ligne reste visible, barrée, avec la raison. Elle ne compte plus dans les totaux."
        confirmLabel="Annuler la ligne"
        danger
        noteLabel="Raison"
        noteRequired
        pending={run.pending}
        error={run.error}
        onConfirm={(reason) =>
          run.run(
            () =>
              kind === "payment"
                ? voidPaymentAction({ id, reason })
                : voidExpenseAction({ id, reason }),
            { success: "Ligne annulée.", onSuccess: () => setOpen(false) },
          )
        }
        onClose={() => {
          setOpen(false);
          run.setError(null);
        }}
      />
    </>
  );
}
