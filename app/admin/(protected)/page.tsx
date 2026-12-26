import Link from "next/link";
import { Briefing } from "@/components/admin/ai/Briefing";
import { ParkGauge } from "@/components/admin/ParkGauge";
import { PlusIcon, BedIcon } from "@/components/admin/icons";
import { EmptyState, PageHeader, Panel, StatusBadge } from "@/components/admin/ui";
import {
  reservationStatusLabel,
  reservationStatusTone,
  roleLabel,
  roomStatusLabel,
} from "@/lib/admin/labels";
import { formatLong, formatShort } from "@/lib/dates";
import type { RoomStatus } from "@/lib/db/schema";
import { isAiDemoEnabled } from "@/lib/ai/config";
import { requireStaffPage } from "@/lib/authz";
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
            className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[#f6fafc]"
          >
            <span className="min-w-0">
              <span className="text-accent-800 block truncate font-semibold">{s.fullName}</span>
              <span className="text-ink-muted block truncate text-sm">
                {s.roomNumbers ? (
                  `Chambre ${s.roomNumbers}`
                ) : (
                  <em className="font-medium text-[#9a5f00] not-italic">Chambre à attribuer</em>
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

/** "Bonjour" until 17:59 in Algiers, "Bonsoir" after. */
function greeting(): string {
  const hour = Number(
    new Intl.DateTimeFormat("fr-FR", {
      hour: "numeric",
      hour12: false,
      timeZone: "Africa/Algiers",
    }).format(new Date()),
  );
  return hour >= 18 ? "Bonsoir" : "Bonjour";
}

/** One thing waiting for a decision: the count, what it is, and where to deal with it. */
function TodoRow({
  count,
  singular,
  plural,
  hint,
  href,
}: {
  count: number;
  singular: string;
  plural: string;
  hint: string;
  href: string;
}) {
  return (
    <li className="flex items-center gap-4 px-5 py-4">
      <span
        className={`font-display w-12 text-[2rem] leading-none font-bold tracking-[-0.03em] ${
          count > 0 ? "text-[#e5532f]" : "text-[#9db2be]"
        }`}
      >
        {count}
      </span>
      <span className="min-w-0 flex-1">
        <span className="text-accent-800 block font-semibold">
          {count === 1 ? singular : plural}
        </span>
        <span className="text-ink-muted block text-sm">{count > 0 ? hint : "Rien à traiter"}</span>
      </span>
      {count > 0 ? (
        <Link href={href} className="a-btn a-btn-secondary a-btn-sm">
          Traiter
        </Link>
      ) : null}
    </li>
  );
}

export default async function DashboardPage() {
  const user = await requireStaffPage();
  const d = await getDashboard();
  const roomOrder: RoomStatus[] = ["available", "occupied", "cleaning", "maintenance"];
  const firstName = user.name.split(/\s+/)[0] ?? user.name;
  // An account named after its role ("Propriétaire") gets a plain greeting.
  const named = firstName.toLowerCase() !== roleLabel[user.role].toLowerCase();
  const hello = greeting();
  const occupancy =
    d.activeRooms > 0 ? Math.round((d.roomsByStatus.occupied / d.activeRooms) * 100) : 0;

  return (
    <>
      <PageHeader
        title={named ? `${hello} ${firstName}` : hello}
        description={`${formatLong(d.today)}. Voici où en sont l’hôtel et le parc.`}
        actions={
          <>
            <Link href="/admin/chambres" className="a-btn a-btn-secondary">
              <BedIcon className="size-[1.125rem]" />
              Plan des chambres
            </Link>
            <Link href="/admin/reservations/nouvelle" className="a-btn a-btn-primary">
              <PlusIcon className="size-[1.125rem]" />
              Nouvelle réservation
            </Link>
          </>
        }
      />

      {isAiDemoEnabled() ? <Briefing /> : null}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,27rem)_minmax(0,1fr)]">
        <ParkGauge
          visitors={d.park.visitors}
          capacity={d.park.capacity}
          closed={!d.park.inSeason}
          caption={
            d.park.inSeason
              ? `Ouvert de ${d.park.hours.open} à ${d.park.hours.close}`
              : "Hors saison : parc fermé"
          }
        />

        <div className="grid gap-5">
          <Panel title="À traiter" flush>
            <ul className="divide-y divide-[var(--a-line-soft)]">
              <TodoRow
                count={d.pendingReservations}
                singular="demande de réservation en attente"
                plural="demandes de réservation en attente"
                hint="Les plus anciennes d’abord"
                href="/admin/reservations?statut=pending&tri=created&ordre=asc"
              />
              <TodoRow
                count={d.pendingDayPasses}
                singular="demande de billets journée en attente"
                plural="demandes de billets journée en attente"
                hint="À confirmer selon la capacité du jour"
                href="/admin/billets?statut=pending"
              />
            </ul>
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
                <p className="flex items-baseline gap-2">
                  <span className="font-display text-accent-800 text-[2rem] leading-none font-bold tracking-[-0.03em]">
                    {occupancy} %
                  </span>
                  <span className="text-ink-muted text-sm">
                    occupées : {d.roomsByStatus.occupied} chambre
                    {d.roomsByStatus.occupied > 1 ? "s" : ""} sur {d.activeRooms}
                  </span>
                </p>
                <div
                  className="mt-3 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-[#e3edf1]"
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
                <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
                  {roomOrder.map((s) => (
                    <div key={s} className="flex items-center gap-2">
                      <span
                        className={`size-2.5 shrink-0 rounded-full ${ROOM_BAR[s]}`}
                        aria-hidden="true"
                      />
                      <dt className="text-ink-muted text-sm">{roomStatusLabel[s]}</dt>
                      <dd className="font-display text-accent-800 ml-auto font-bold">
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

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <Panel title={`Arrivées aujourd’hui (${d.arrivals.length})`} flush>
          <StayList stays={d.arrivals} empty="Aucune arrivée prévue" />
        </Panel>
        <Panel title={`Départs aujourd’hui (${d.departures.length})`} flush>
          <StayList stays={d.departures} empty="Aucun départ prévu" />
        </Panel>
      </div>

      <Panel className="mt-5" title={`Clients en séjour (${d.inHouse.length})`} flush>
        <StayList
          stays={d.inHouse}
          empty="Personne n’est en séjour pour le moment"
          showDates="out"
        />
      </Panel>
    </>
  );
}
