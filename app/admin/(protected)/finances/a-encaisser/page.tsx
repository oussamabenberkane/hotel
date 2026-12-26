import Link from "next/link";
import { PaymentButton } from "@/components/admin/FinanceForms";
import { EmptyState, PageHeader, Panel, StatusBadge } from "@/components/admin/ui";
import { requirePagePermission } from "@/lib/authz";
import { formatShort, todayInAlgiers } from "@/lib/dates";
import { formatDA } from "@/lib/format";
import { getOutstanding } from "@/lib/queries/admin/finance";

export const metadata = { title: "À encaisser" };

export default async function OutstandingPage() {
  await requirePagePermission("finances.manage");
  const rows = await getOutstanding();
  const today = todayInAlgiers();
  const total = rows.reduce((s, r) => s + r.remaining, 0);

  return (
    <>
      <PageHeader
        title="À encaisser"
        description="Séjours et billets confirmés qui ne sont pas payés en entier, du plus ancien au plus récent."
        actions={
          rows.length > 0 ? (
            <p className="text-ink-muted text-right">
              Total à encaisser
              <span className="font-display text-accent-800 block text-2xl font-bold tabular-nums">
                {formatDA(total)}
              </span>
            </p>
          ) : null
        }
      />
      <Panel flush>
        {rows.length === 0 ? (
          <EmptyState title="Tout est encaissé">
            Les réservations et billets confirmés sont payés en entier.
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="a-table">
              <thead>
                <tr>
                  <th scope="col">Client</th>
                  <th scope="col">Date</th>
                  <th scope="col" className="text-right">
                    Total
                  </th>
                  <th scope="col" className="text-right">
                    Déjà payé
                  </th>
                  <th scope="col" className="text-right">
                    Reste
                  </th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const late = r.date < today;
                  return (
                    <tr key={`${r.kind}-${r.id}`}>
                      <td>
                        <span className="text-accent-800 block font-semibold">{r.fullName}</span>
                        <span className="text-ink-muted block text-sm">
                          {r.kind === "reservation" ? (
                            <Link
                              href={`/admin/reservations/${r.id}`}
                              className="text-primary-700 hover:underline"
                            >
                              {r.reference}
                            </Link>
                          ) : (
                            <>{r.reference} · billet journée</>
                          )}
                        </span>
                      </td>
                      <td className="whitespace-nowrap">
                        {formatShort(r.date)}
                        {late ? (
                          <span className="ml-2">
                            <StatusBadge tone="amber">Passé</StatusBadge>
                          </span>
                        ) : null}
                      </td>
                      <td className="text-right tabular-nums">{formatDA(r.total)}</td>
                      <td className="text-right tabular-nums">{formatDA(r.paid)}</td>
                      <td className="text-accent-800 text-right font-bold tabular-nums">
                        {formatDA(r.remaining)}
                      </td>
                      <td className="text-right">
                        <PaymentButton
                          today={today}
                          target={{
                            kind: r.kind,
                            id: r.id,
                            label: `${r.reference} · ${r.fullName}`,
                            remaining: r.remaining,
                          }}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
