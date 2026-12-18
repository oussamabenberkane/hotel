import { PaymentButton } from "@/components/admin/FinanceForms";
import { Panel } from "@/components/admin/ui";
import { paymentMethodLabel } from "@/lib/admin/labels";
import { formatShort } from "@/lib/dates";
import { formatDA } from "@/lib/format";
import type { ReservationMoney } from "@/lib/queries/admin/finance";

/** Owner only: what was paid on a reservation, and what is left. Rendered by the page only for the owner. */
export function PaymentsPanel({
  reservationId,
  label,
  money,
  today,
  canReceive,
}: {
  reservationId: string;
  label: string;
  money: ReservationMoney;
  today: string;
  /** False for a declined or cancelled reservation. */
  canReceive: boolean;
}) {
  const remaining = money.total != null ? Math.max(0, money.total - money.paid) : null;
  return (
    <Panel
      title="Paiements"
      description="Visible par le propriétaire seulement."
      actions={
        canReceive && remaining !== 0 ? (
          <PaymentButton
            today={today}
            target={{ kind: "reservation", id: reservationId, label, remaining }}
          >
            Enregistrer un paiement
          </PaymentButton>
        ) : null
      }
    >
      <dl className="grid grid-cols-3 gap-4 tabular-nums">
        <div>
          <dt className="text-ink-muted text-sm">Total</dt>
          <dd className="text-accent-800 font-semibold">
            {money.total != null ? formatDA(money.total) : "Non fixé"}
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted text-sm">Payé</dt>
          <dd className="text-accent-800 font-semibold">{formatDA(money.paid)}</dd>
        </div>
        <div>
          <dt className="text-ink-muted text-sm">Reste</dt>
          <dd className="font-display text-accent-800 font-bold">
            {remaining != null ? formatDA(remaining) : "—"}
          </dd>
        </div>
      </dl>
      {money.payments.length > 0 ? (
        <ul className="mt-4 divide-y divide-[var(--a-line-soft)] border-t border-[var(--a-line-soft)]">
          {money.payments.map((p) => (
            <li
              key={p.id}
              className={`flex items-baseline justify-between gap-3 py-2.5 ${p.voided ? "line-through opacity-50" : ""}`}
            >
              <span>
                {formatShort(p.paidOn)} · {paymentMethodLabel[p.method]}
                {p.note ? <span className="text-ink-muted"> · {p.note}</span> : null}
              </span>
              <span className="font-semibold tabular-nums">{formatDA(p.amount)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-ink-muted mt-4 text-sm">Aucun paiement enregistré.</p>
      )}
    </Panel>
  );
}
