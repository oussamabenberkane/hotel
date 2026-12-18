import Link from "next/link";
import { CashflowChart } from "@/components/admin/finance/CashflowChart";
import { MonthNav } from "@/components/admin/finance/MonthNav";
import { PageHeader, Panel } from "@/components/admin/ui";
import { expenseCategoryLabel, paymentMethodLabel } from "@/lib/admin/labels";
import { requirePagePermission } from "@/lib/authz";
import { formatMonth } from "@/lib/dates";
import { formatDA } from "@/lib/format";
import { currentMonth, getFinanceOverview, isMonth } from "@/lib/queries/admin/finance";

export const metadata = { title: "Finances" };

/** A label, a figure and a bar showing its share of the total. */
function ShareRow({
  label,
  amount,
  total,
  tone,
}: {
  label: string;
  amount: number;
  total: number;
  tone: string;
}) {
  const pct = total > 0 ? Math.round((amount / total) * 100) : 0;
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-accent-800 font-medium">{label}</span>
        <span className="tabular-nums">
          <span className="font-semibold">{formatDA(amount)}</span>
          <span className="text-ink-muted ml-2 text-sm">{pct} %</span>
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#e3edf1]" aria-hidden="true">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: tone }} />
      </div>
    </li>
  );
}

export default async function FinancesPage({
  searchParams,
}: {
  searchParams: Promise<{ mois?: string }>;
}) {
  await requirePagePermission("finances.manage");
  const { mois } = await searchParams;
  const now = currentMonth();
  const month = isMonth(mois) && mois <= now ? mois : now;
  const d = await getFinanceOverview(month);
  const negative = d.net < 0;

  return (
    <>
      <PageHeader
        title="Finances"
        description="L’argent réellement reçu et dépensé, jour après jour. Réservé au propriétaire."
        actions={<MonthNav month={month} basePath="/admin/finances" />}
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <Panel title={`Résultat de ${formatMonth(`${month}-01`)}`}>
          <dl className="grid gap-y-3 tabular-nums">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-accent-800 font-semibold">Encaissé</dt>
              <dd className="font-display text-accent-800 text-2xl font-bold tracking-[-0.02em]">
                {formatDA(d.income)}
              </dd>
            </div>
            <div className="text-ink-muted -mt-2 flex flex-wrap justify-between gap-x-6 pl-4 text-sm">
              <span>Hébergement {formatDA(d.incomeLodging)}</span>
              <span>Billets journée {formatDA(d.incomePark)}</span>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-b border-[var(--a-line)] pb-3">
              <dt className="text-accent-800 font-semibold">Dépensé</dt>
              <dd className="font-display text-2xl font-bold tracking-[-0.02em] text-[#c7432a]">
                {d.spent > 0 ? "−\u00a0" : ""}
                {formatDA(d.spent)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 pt-1">
              <dt className="font-display text-accent-800 text-lg font-bold">Résultat net</dt>
              <dd
                className={`font-display border-b-[6px] border-double text-[2.5rem] leading-none font-bold tracking-[-0.03em] ${
                  negative ? "border-[#ff6b4a] text-[#c7432a]" : "text-accent-800 border-[#0a86ab]"
                }`}
              >
                {formatDA(d.net)}
              </dd>
            </div>
          </dl>
        </Panel>

        <Panel title="Reste à encaisser">
          <p className="font-display text-accent-800 text-[2rem] leading-none font-bold tracking-[-0.03em] tabular-nums">
            {formatDA(d.outstanding)}
          </p>
          <p className="text-ink-muted mt-2 text-sm">
            {d.outstandingCount === 0
              ? "Tous les dossiers confirmés sont payés."
              : `Sur ${d.outstandingCount} dossier${d.outstandingCount > 1 ? "s" : ""} confirmé${d.outstandingCount > 1 ? "s" : ""} ou utilisé${d.outstandingCount > 1 ? "s" : ""}, tous mois confondus.`}
          </p>
          {d.outstandingCount > 0 ? (
            <Link href="/admin/finances/a-encaisser" className="a-btn a-btn-secondary mt-4">
              Voir les dossiers
            </Link>
          ) : null}
        </Panel>
      </div>

      <Panel className="mt-5" title="Douze mois" description="Cliquez sur un mois pour l’ouvrir.">
        <CashflowChart series={d.series} selected={month} />
      </Panel>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <Panel title="Encaissements par moyen de paiement">
          {d.byMethod.length === 0 ? (
            <p className="text-ink-muted text-sm">Aucun encaissement ce mois-ci.</p>
          ) : (
            <ul className="grid gap-4">
              {d.byMethod.map((m) => (
                <ShareRow
                  key={m.method}
                  label={paymentMethodLabel[m.method]}
                  amount={m.amount}
                  total={d.income}
                  tone="#0a86ab"
                />
              ))}
            </ul>
          )}
        </Panel>
        <Panel
          title="Dépenses par catégorie"
          actions={
            <Link
              href={`/admin/finances/journal?mois=${month}`}
              className="text-primary-700 text-sm font-semibold hover:underline"
            >
              Ouvrir le journal
            </Link>
          }
        >
          {d.byCategory.length === 0 ? (
            <p className="text-ink-muted text-sm">Aucune dépense ce mois-ci.</p>
          ) : (
            <ul className="grid gap-4">
              {d.byCategory.map((c) => (
                <ShareRow
                  key={c.category}
                  label={expenseCategoryLabel[c.category]}
                  amount={c.amount}
                  total={d.spent}
                  tone="#ff6b4a"
                />
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
