import Link from "next/link";
import { EmptyState, PageHeader, Pagination, Panel, StatusBadge } from "@/components/admin/ui";
import { ArrowUpDownIcon, PlusIcon, SearchIcon } from "@/components/admin/icons";
import { reservationStatusLabel, reservationStatusTone, sourceLabel } from "@/lib/admin/labels";
import {
  parseReservationParams,
  RESERVATION_TABS,
  withParams,
  type RawParams,
} from "@/lib/admin/params";
import { can, requirePagePermission } from "@/lib/authz";
import { formatDA } from "@/lib/format";
import { formatShort, nightsBetween } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { roomTypes } from "@/lib/db/schema";
import {
  listReservations,
  RESERVATIONS_PAGE_SIZE,
  type ReservationSort,
} from "@/lib/queries/admin/reservations";
import { asc } from "drizzle-orm";

export const metadata = { title: "Réservations" };

function SortHeader({
  label,
  sort,
  current,
  dir,
  raw,
}: {
  label: string;
  sort: ReservationSort;
  current: ReservationSort;
  dir: "asc" | "desc";
  raw: RawParams;
}) {
  const active = current === sort;
  const next = active && dir === "desc" ? "asc" : "desc";
  return (
    <th scope="col" aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"}>
      <Link
        href={`/admin/reservations${withParams(raw, { tri: sort, ordre: next, page: undefined })}`}
        className={`hover:text-accent-800 inline-flex items-center gap-1 ${active ? "text-accent-800" : ""}`}
      >
        {label}
        <ArrowUpDownIcon className={`size-3.5 ${active ? "" : "opacity-40"}`} />
      </Link>
    </th>
  );
}

export default async function ReservationsPage({
  searchParams,
}: {
  searchParams: Promise<RawParams>;
}) {
  const user = await requirePagePermission("reservations.view");
  const raw = await searchParams;
  const { filters, tab } = parseReservationParams(raw);
  const [{ rows, total }, types] = await Promise.all([
    listReservations(filters),
    getDb()
      .select({ id: roomTypes.id, name: roomTypes.name })
      .from(roomTypes)
      .orderBy(asc(roomTypes.sortOrder)),
  ]);
  const filtered = Boolean(
    filters.q || filters.from || filters.to || filters.source || filters.roomTypeId || tab,
  );

  return (
    <>
      <PageHeader
        title="Réservations"
        description="Les demandes du site, les réservations par téléphone et les clients sans réservation."
        actions={
          can(user.role, "reservations.handle") ? (
            <Link href="/admin/reservations/nouvelle" className="a-btn a-btn-primary">
              <PlusIcon className="size-4" />
              Nouvelle réservation
            </Link>
          ) : null
        }
      />

      <nav aria-label="Filtrer par statut" className="mb-4 flex flex-wrap gap-1.5">
        {RESERVATION_TABS.map((t) => (
          <Link
            key={t.value}
            href={`/admin/reservations${withParams(raw, { statut: t.value || undefined, page: undefined })}`}
            aria-current={tab === t.value ? "page" : undefined}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${
              tab === t.value
                ? "border-accent-800 bg-accent-800 text-white"
                : "text-accent-800 hover:border-primary-500 border-[#cfdde4] bg-white"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      <form
        method="get"
        action="/admin/reservations"
        className="a-panel mb-4 grid gap-3 p-4 md:grid-cols-6"
      >
        {tab ? <input type="hidden" name="statut" value={tab} /> : null}
        <div className="md:col-span-2">
          <label htmlFor="f-q" className="text-accent-800 mb-1 block text-sm font-semibold">
            Recherche
          </label>
          <div className="relative">
            <SearchIcon className="text-ink-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <input
              id="f-q"
              name="q"
              defaultValue={filters.q}
              placeholder="Référence, nom, téléphone, e-mail"
              className="a-input pl-9"
            />
          </div>
        </div>
        <div>
          <label htmlFor="f-source" className="text-accent-800 mb-1 block text-sm font-semibold">
            Origine
          </label>
          <select
            id="f-source"
            name="source"
            defaultValue={filters.source ?? ""}
            className="a-input"
          >
            <option value="">Toutes</option>
            {Object.entries(sourceLabel).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-type" className="text-accent-800 mb-1 block text-sm font-semibold">
            Type de chambre
          </label>
          <select
            id="f-type"
            name="type"
            defaultValue={filters.roomTypeId ?? ""}
            className="a-input"
          >
            <option value="">Tous</option>
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-du" className="text-accent-800 mb-1 block text-sm font-semibold">
            Arrivée du
          </label>
          <input id="f-du" type="date" name="du" defaultValue={filters.from} className="a-input" />
        </div>
        <div>
          <label htmlFor="f-au" className="text-accent-800 mb-1 block text-sm font-semibold">
            Arrivée au
          </label>
          <input id="f-au" type="date" name="au" defaultValue={filters.to} className="a-input" />
        </div>
        <div className="flex items-center gap-2 md:col-span-6">
          <button type="submit" className="a-btn a-btn-primary">
            Filtrer
          </button>
          {filtered ? (
            <Link href="/admin/reservations" className="a-btn a-btn-quiet">
              Réinitialiser
            </Link>
          ) : null}
        </div>
      </form>

      <Panel flush>
        {rows.length === 0 ? (
          <EmptyState
            title={
              filtered ? "Aucune réservation ne correspond" : "Aucune réservation pour l’instant"
            }
          >
            {filtered
              ? "Élargissez les dates ou retirez un filtre."
              : "Les demandes du site apparaîtront ici dès qu’elles arrivent."}
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="a-table">
              <thead>
                <tr>
                  <th scope="col">Référence</th>
                  <SortHeader
                    label="Client"
                    sort="name"
                    current={filters.sort}
                    dir={filters.dir}
                    raw={raw}
                  />
                  <SortHeader
                    label="Séjour"
                    sort="arrival"
                    current={filters.sort}
                    dir={filters.dir}
                    raw={raw}
                  />
                  <th scope="col">Chambre</th>
                  <SortHeader
                    label="Statut"
                    sort="status"
                    current={filters.sort}
                    dir={filters.dir}
                    raw={raw}
                  />
                  <SortHeader
                    label="Reçue le"
                    sort="created"
                    current={filters.sort}
                    dir={filters.dir}
                    raw={raw}
                  />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap">
                      <Link
                        href={`/admin/reservations/${r.id}`}
                        className="a-mono text-primary-700 text-[0.8125rem] font-semibold hover:underline"
                      >
                        {r.reference}
                      </Link>
                      <span className="text-ink-muted block text-xs">{sourceLabel[r.source]}</span>
                      {r.unreadNotes > 0 ? (
                        <Link
                          href={`/admin/reservations/${r.id}`}
                          className="mt-1 inline-block rounded-full bg-[#fff1c2] px-2 py-0.5 text-xs font-bold text-[#6b4a00]"
                        >
                          {r.unreadNotes === 1 ? "1 message" : `${r.unreadNotes} messages`}
                        </Link>
                      ) : null}
                    </td>
                    <td>
                      <span className="text-accent-800 block font-semibold">{r.fullName}</span>
                      <span className="text-ink-muted block text-sm">{r.phone}</span>
                    </td>
                    <td className="whitespace-nowrap">
                      {formatShort(r.checkIn)} → {formatShort(r.checkOut)}
                      <span className="text-ink-muted block text-sm">
                        {nightsBetween(r.checkIn, r.checkOut)} nuit(s) · {r.adults + r.children}{" "}
                        pers.
                      </span>
                    </td>
                    <td>
                      {r.roomTypeName ?? <span className="text-[#8a5a00]">Type à choisir</span>}
                      <span className="text-ink-muted block text-sm">
                        {r.roomNumbers
                          ? `Chambre ${r.roomNumbers}`
                          : r.roomsCount > 1
                            ? `${r.roomsCount} chambres`
                            : "Non attribuée"}
                        {r.quotedTotalDzd != null ? ` · ${formatDA(r.quotedTotalDzd)}` : ""}
                      </span>
                    </td>
                    <td>
                      <StatusBadge tone={reservationStatusTone[r.status]}>
                        {reservationStatusLabel[r.status]}
                      </StatusBadge>
                    </td>
                    <td className="text-ink-muted whitespace-nowrap">
                      {new Intl.DateTimeFormat("fr-FR", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: "Africa/Algiers",
                      }).format(r.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {total > 0 ? (
          <Pagination
            page={filters.page}
            pageSize={RESERVATIONS_PAGE_SIZE}
            total={total}
            hrefFor={(p) =>
              `/admin/reservations${withParams(raw, { page: p > 1 ? String(p) : undefined })}`
            }
          />
        ) : null}
      </Panel>
    </>
  );
}
