import Link from "next/link";
import { ParkGauge } from "@/components/admin/ParkGauge";
import { EmptyState, PageHeader, Panel, StatusBadge } from "@/components/admin/ui";
import { reservationStatusLabel, reservationStatusTone, roomStatusLabel } from "@/lib/admin/labels";
import { formatShort } from "@/lib/dates";
import type { RoomStatus } from "@/lib/db/schema";
import { requireRole } from "@/lib/authz";
import { getDashboard, type DashboardStay } from "@/lib/queries/admin/dashboard";

export const metadata = { title: "Tableau de bord" };

const ROOM_BAR: Record<RoomStatus, string> = {
  available: "bg-[#2f9e5b]",
  occupied: "bg-[#2f6fb8]",
  cleaning: "bg-[#d98e04]",
  maintenance: "bg-[#e0486b]",
};

function StayList({
  stays,
  empty,
  showDates,
}: {
  stays: DashboardStay[];
  empty: string;
  showDates?: "out";
}) {
  if (stays.length === 0) return <EmptyState title={empty} />;
  return (
    <ul className="divide-y divide-[var(--a-line-soft)]">
      {stays.map((s) => (
        <li key={s.id}>
          <Link
            href={`/admin/reservations/${s.id}`}
            className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-[#f6fbfb]"
          >
            <span className="min-w-0">
              <span className="text-accent-800 block truncate font-semibold">{s.fullName}</span>
              <span className="text-ink-muted block truncate text-sm">
                {s.roomNumbers ? (
                  `Chambre ${s.roomNumbers}`
                ) : (
                  <em className="text-[#8a5a00] not-italic">Chambre à attribuer</em>
                )}
                {" · "}
                {s.roomTypeName ?? "Type à choisir"}
                {" · "}
                {s.adults + s.children} pers.
                {showDates === "out" ? ` · départ ${formatShort(s.checkOut)}` : ""}
              </span>
            </span>
            <StatusBadge tone={reservationStatusTone[s.status]}>
              {reservationStatusLabel[s.status]}
            </StatusBadge>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function DashboardPage() {
  await requireRole("owner", "receptionist");
  const d = await getDashboard();
  const roomOrder: RoomStatus[] = ["available", "occupied", "cleaning", "maintenance"];

  return (
    <>
      <PageHeader
        title="Tableau de bord"
        description="Ce qui se passe aujourd’hui à l’hôtel et au parc."
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="grid gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Link
              href="/admin/reservations?statut=pending&tri=created&ordre=asc"
              className="a-panel hover:border-primary-400 group block p-5 transition-colors"
            >
              <p className="font-display text-accent-800 text-4xl leading-none font-medium">
                {d.pendingReservations}
              </p>
              <p className="text-ink mt-2 font-semibold">
                {d.pendingReservations > 1 ? "demandes de réservation" : "demande de réservation"}{" "}
                en attente
              </p>
              <p className="text-ink-muted group-hover:text-primary-700 text-sm">
                {d.pendingReservations > 0 ? "Les plus anciennes d’abord" : "Rien à traiter"}
              </p>
            </Link>
            <Link
              href="/admin/billets?statut=pending"
              className="a-panel hover:border-primary-400 group block p-5 transition-colors"
            >
              <p className="font-display text-accent-800 text-4xl leading-none font-medium">
                {d.pendingDayPasses}
              </p>
              <p className="text-ink mt-2 font-semibold">
                {d.pendingDayPasses > 1 ? "demandes de billets" : "demande de billets"} en attente
              </p>
              <p className="text-ink-muted group-hover:text-primary-700 text-sm">
                {d.pendingDayPasses > 0 ? "À confirmer selon la capacité" : "Rien à traiter"}
              </p>
            </Link>
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <Panel title={`Arrivées aujourd’hui (${d.arrivals.length})`} flush>
              <StayList stays={d.arrivals} empty="Aucune arrivée prévue" />
            </Panel>
            <Panel title={`Départs aujourd’hui (${d.departures.length})`} flush>
              <StayList stays={d.departures} empty="Aucun départ prévu" />
            </Panel>
          </div>

          <Panel title={`Clients en séjour (${d.inHouse.length})`} flush>
            <StayList
              stays={d.inHouse}
              empty="Personne n’est en séjour pour le moment"
              showDates="out"
            />
          </Panel>
        </div>

        <div className="grid gap-5">
          <Panel title="Parc aujourd’hui">
            <ParkGauge
              visitors={d.park.visitors}
              capacity={d.park.capacity}
              caption={
                d.park.inSeason
                  ? `Ouvert de ${d.park.hours.open} à ${d.park.hours.close}`
                  : "Hors saison : parc fermé"
              }
            />
            <p className="text-ink-muted mt-3 text-sm">
              Visiteurs confirmés par billet. La capacité se règle dans les réglages.
            </p>
          </Panel>

          <Panel
            title="Chambres"
            actions={
              <Link
                href="/admin/chambres"
                className="text-primary-700 text-sm font-semibold hover:underline"
              >
                Voir le plan
              </Link>
            }
          >
            {d.activeRooms === 0 ? (
              <p className="text-ink-muted text-sm">Aucune chambre active.</p>
            ) : (
              <>
                <div
                  className="flex h-3 overflow-hidden rounded-full bg-[#e3edef]"
                  role="img"
                  aria-label={roomOrder
                    .map((s) => `${roomStatusLabel[s]} : ${d.roomsByStatus[s]}`)
                    .join(", ")}
                >
                  {roomOrder.map((s) =>
                    d.roomsByStatus[s] > 0 ? (
                      <span
                        key={s}
                        className={ROOM_BAR[s]}
                        style={{ width: `${(d.roomsByStatus[s] / d.activeRooms) * 100}%` }}
                      />
                    ) : null,
                  )}
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2">
                  {roomOrder.map((s) => (
                    <div key={s} className="flex items-center gap-2">
                      <span className={`size-2.5 rounded-full ${ROOM_BAR[s]}`} aria-hidden="true" />
                      <dt className="text-ink-muted text-sm">{roomStatusLabel[s]}</dt>
                      <dd className="text-accent-800 ml-auto font-semibold">
                        {d.roomsByStatus[s]}
                      </dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
