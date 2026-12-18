import Link from "next/link";
import { DayPassActions } from "@/components/admin/DayPassActions";
import { EmptyState, PageHeader, Pagination, Panel, StatusBadge } from "@/components/admin/ui";
import { SearchIcon } from "@/components/admin/icons";
import { dayPassStatusLabel, dayPassStatusTone } from "@/lib/admin/labels";
import { DAY_PASS_TABS, parseDayPassParams, withParams, type RawParams } from "@/lib/admin/params";
import { can, requirePagePermission } from "@/lib/authz";
import { formatDA } from "@/lib/format";
import { formatShort, formatWeekday, todayInAlgiers } from "@/lib/dates";
import {
  DAY_PASS_PAGE_SIZE,
  getCapacityStrip,
  listDayPasses,
  type DayPassDay,
} from "@/lib/queries/admin/day-passes";

export const metadata = { title: "Billets journée" };

function CapacityBar({ day, compact = false }: { day: DayPassDay; compact?: boolean }) {
  const pct =
    day.capacity > 0 ? Math.min(100, Math.round((day.confirmed / day.capacity) * 100)) : 0;
  return (
    <div className={compact ? "min-w-32" : ""}>
      <div
        className="h-2 overflow-hidden rounded-full bg-[#dcecef]"
        role="meter"
        aria-label={`Capacité du ${day.date}`}
        aria-valuemin={0}
        aria-valuemax={day.capacity}
        aria-valuenow={day.confirmed}
      >
        <div
          className={`h-full rounded-full ${pct >= 100 ? "bg-[#e0486b]" : pct >= 85 ? "bg-[#d98e04]" : "bg-primary-500"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-ink-muted mt-1 text-[0.8125rem]">
        {day.inSeason
          ? `${day.confirmed} / ${day.capacity} · reste ${day.remaining}`
          : "Hors saison"}
      </p>
    </div>
  );
}

export default async function DayPassesPage({
  searchParams,
}: {
  searchParams: Promise<RawParams>;
}) {
  const user = await requirePagePermission("daypasses.view");
  const raw = await searchParams;
  const { filters, tab } = parseDayPassParams(raw);
  const today = todayInAlgiers();
  const [list, strip] = await Promise.all([listDayPasses(filters), getCapacityStrip(today, 7)]);
  const canHandle = can(user.role, "daypasses.handle");
  const filtered = Boolean(filters.q || filters.from || filters.to || tab);

  return (
    <>
      <PageHeader
        title="Billets journée"
        description="Demandes d’accès au parc. Une confirmation compte dans la capacité du jour."
        actions={
          <Link href="/admin/billets/valider" className="a-btn a-btn-primary">
            Valider un billet
          </Link>
        }
      />

      <Panel title="Capacité des 7 prochains jours" className="mb-5">
        <ol className="grid grid-cols-2 gap-4 sm:grid-cols-4 xl:grid-cols-7">
          {strip.map((day) => (
            <li key={day.date}>
              <Link
                href={`/admin/billets${withParams({}, { jour: day.date })}`}
                className="block rounded-[3px] hover:bg-[#f6fbfb]"
                title="Voir les demandes de ce jour"
              >
                <p className="text-accent-800 text-sm font-semibold first-letter:uppercase">
                  {day.date === today ? "Aujourd’hui" : formatWeekday(day.date)}{" "}
                  <span className="text-ink-muted font-normal">{formatShort(day.date)}</span>
                </p>
                <CapacityBar day={day} compact />
              </Link>
            </li>
          ))}
        </ol>
      </Panel>

      <nav aria-label="Filtrer par statut" className="mb-4 flex flex-wrap gap-1.5">
        {DAY_PASS_TABS.map((t) => (
          <Link
            key={t.value}
            href={`/admin/billets${withParams(raw, { statut: t.value || undefined, page: undefined })}`}
            aria-current={tab === t.value ? "page" : undefined}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${
              tab === t.value
                ? "border-accent-800 bg-accent-800 text-white"
                : "text-accent-800 hover:border-primary-500 border-[#b9ccd1] bg-white"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      <form
        method="get"
        action="/admin/billets"
        className="a-panel mb-4 grid gap-3 p-4 md:grid-cols-5"
      >
        {tab ? <input type="hidden" name="statut" value={tab} /> : null}
        <div className="md:col-span-2">
          <label htmlFor="d-q" className="text-accent-800 mb-1 block text-sm font-semibold">
            Recherche
          </label>
          <div className="relative">
            <SearchIcon className="text-ink-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <input
              id="d-q"
              name="q"
              defaultValue={filters.q}
              placeholder="Référence, nom, téléphone, e-mail"
              className="a-input pl-9"
            />
          </div>
        </div>
        <div>
          <label htmlFor="d-du" className="text-accent-800 mb-1 block text-sm font-semibold">
            Visite du
          </label>
          <input id="d-du" type="date" name="du" defaultValue={filters.from} className="a-input" />
        </div>
        <div>
          <label htmlFor="d-au" className="text-accent-800 mb-1 block text-sm font-semibold">
            Visite au
          </label>
          <input id="d-au" type="date" name="au" defaultValue={filters.to} className="a-input" />
        </div>
        <div className="flex items-end gap-2">
          <button type="submit" className="a-btn a-btn-primary">
            Filtrer
          </button>
          {filtered ? (
            <Link href="/admin/billets" className="a-btn a-btn-quiet">
              Réinitialiser
            </Link>
          ) : null}
        </div>
      </form>

      <Panel flush>
        {list.rows.length === 0 ? (
          <EmptyState
            title={
              filtered ? "Aucune demande ne correspond" : "Aucune demande de billets pour l’instant"
            }
          >
            {filtered
              ? "Élargissez les dates ou retirez un filtre."
              : "Les demandes du site apparaîtront ici."}
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="a-table">
              <thead>
                <tr>
                  <th scope="col">Visite</th>
                  <th scope="col">Client</th>
                  <th scope="col">Groupe</th>
                  <th scope="col">Capacité du jour</th>
                  <th scope="col">Statut</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {list.rows.map((r) => {
                  const day = list.days[r.visitDate];
                  const party = r.adults + r.children;
                  return (
                    <tr key={r.id}>
                      <td className="whitespace-nowrap">
                        <span className="text-accent-800 block font-semibold first-letter:uppercase">
                          {formatWeekday(r.visitDate)} {formatShort(r.visitDate)}
                        </span>
                        <span className="text-ink-muted text-xs">{r.reference}</span>
                      </td>
                      <td>
                        <span className="text-accent-800 block font-semibold">{r.fullName}</span>
                        <span className="text-ink-muted block text-sm">{r.phone}</span>
                      </td>
                      <td className="whitespace-nowrap">
                        {party} pers.
                        <span className="text-ink-muted block text-sm">
                          {r.adults} adulte(s){r.children > 0 ? `, ${r.children} enfant(s)` : ""} ·{" "}
                          {formatDA(r.estimatedTotalDzd)}
                        </span>
                      </td>
                      <td className="w-56">{day ? <CapacityBar day={day} /> : null}</td>
                      <td>
                        <StatusBadge tone={dayPassStatusTone[r.status]}>
                          {dayPassStatusLabel[r.status]}
                        </StatusBadge>
                      </td>
                      <td>
                        <DayPassActions
                          id={r.id}
                          status={r.status}
                          party={party}
                          remaining={day?.remaining ?? 0}
                          inSeason={day?.inSeason ?? true}
                          canHandle={canHandle}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {list.total > 0 ? (
          <Pagination
            page={filters.page}
            pageSize={DAY_PASS_PAGE_SIZE}
            total={list.total}
            hrefFor={(p) =>
              `/admin/billets${withParams(raw, { page: p > 1 ? String(p) : undefined })}`
            }
          />
        ) : null}
      </Panel>
    </>
  );
}
