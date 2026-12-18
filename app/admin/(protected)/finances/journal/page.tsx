import Link from "next/link";
import { ExpenseButton, VoidButton } from "@/components/admin/FinanceForms";
import { MonthNav } from "@/components/admin/finance/MonthNav";
import { EmptyState, PageHeader, Panel, StatusBadge } from "@/components/admin/ui";
import { expenseCategoryLabel, paymentMethodLabel } from "@/lib/admin/labels";
import { requirePagePermission } from "@/lib/authz";
import { formatShort, todayInAlgiers } from "@/lib/dates";
import { formatDA } from "@/lib/format";
import { currentMonth, getLedger, isMonth } from "@/lib/queries/admin/finance";

export const metadata = { title: "Journal des finances" };

export default async function JournalPage({
  searchParams,
}: {
  searchParams: Promise<{ mois?: string }>;
}) {
  await requirePagePermission("finances.manage");
  const { mois } = await searchParams;
  const now = currentMonth();
  const month = isMonth(mois) && mois <= now ? mois : now;
  const entries = await getLedger(month);
  const live = entries.filter((e) => !e.voided);
  const income = live.filter((e) => e.type === "payment").reduce((s, e) => s + e.amount, 0);
  const spent = live.filter((e) => e.type === "expense").reduce((s, e) => s + e.amount, 0);

  return (
    <>
      <PageHeader
        title="Journal"
        description="Chaque paiement reçu et chaque dépense. Une ligne annulée reste visible, barrée : rien n’est effacé."
        actions={
          <>
            <MonthNav month={month} basePath="/admin/finances/journal" />
            <ExpenseButton today={todayInAlgiers()} />
          </>
        }
      />
      <Panel flush>
        {entries.length === 0 ? (
          <EmptyState
            title="Rien d’enregistré ce mois-ci"
            action={{ href: "/admin/finances/a-encaisser", label: "Encaisser un paiement" }}
          >
            Les paiements s’enregistrent depuis « À encaisser » ou depuis la fiche d’une
            réservation.
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="a-table">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Libellé</th>
                  <th scope="col">Détail</th>
                  <th scope="col" className="text-right">
                    Encaissé
                  </th>
                  <th scope="col" className="text-right">
                    Dépensé
                  </th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => {
                  const struck = e.voided ? "line-through decoration-[#9db2be] opacity-60" : "";
                  return (
                    <tr key={`${e.type}-${e.id}`}>
                      <td className={`whitespace-nowrap ${struck}`}>{formatShort(e.date)}</td>
                      <td className={struck}>
                        {e.type === "payment" ? (
                          <>
                            <span className="text-accent-800 block font-semibold">{e.who}</span>
                            <span className="text-ink-muted block text-sm">{e.reference}</span>
                          </>
                        ) : (
                          <>
                            <span className="text-accent-800 block font-semibold">{e.label}</span>
                            <span className="text-ink-muted block text-sm">
                              {expenseCategoryLabel[e.category]}
                            </span>
                          </>
                        )}
                      </td>
                      <td className="text-ink-muted text-sm">
                        {e.voided ? (
                          <span>
                            <StatusBadge tone="rose">Annulé</StatusBadge>
                            <span className="mt-1 block">
                              {e.voided.reason}
                              {e.voided.by ? ` (${e.voided.by})` : ""}
                            </span>
                          </span>
                        ) : (
                          <>
                            {e.type === "payment" ? paymentMethodLabel[e.method] : null}
                            {e.note ? <span className="block">{e.note}</span> : null}
                          </>
                        )}
                      </td>
                      <td className={`text-right font-semibold tabular-nums ${struck}`}>
                        {e.type === "payment" ? formatDA(e.amount) : ""}
                      </td>
                      <td
                        className={`text-right font-semibold text-[#c7432a] tabular-nums ${struck}`}
                      >
                        {e.type === "expense" ? formatDA(e.amount) : ""}
                      </td>
                      <td className="text-right">
                        {e.voided ? null : <VoidButton kind={e.type} id={e.id} />}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[var(--a-line)] bg-[#f6fafc] font-bold">
                  <td colSpan={3} className="text-accent-800 px-4 py-3">
                    Total du mois
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatDA(income)}</td>
                  <td className="px-4 py-3 text-right text-[#c7432a] tabular-nums">
                    {formatDA(spent)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Panel>
      <p className="text-ink-muted mt-3 text-sm">
        <Link href="/admin/finances" className="text-primary-700 font-semibold hover:underline">
          Retour à la vue d’ensemble
        </Link>
      </p>
    </>
  );
}
