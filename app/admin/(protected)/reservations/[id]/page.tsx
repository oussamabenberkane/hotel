import Link from "next/link";
import { notFound } from "next/navigation";
import { GuestLinkPanel } from "@/components/admin/GuestLinkPanel";
import { MarkNotesSeen } from "@/components/admin/GuestNotesPanel";
import { ReservationActions } from "@/components/admin/ReservationActions";
import { PaymentsPanel } from "@/components/admin/finance/PaymentsPanel";
import { PageHeader, Panel, StatusBadge } from "@/components/admin/ui";
import {
  eventLabel,
  reservationStatusLabel,
  reservationStatusTone,
  sourceLabel,
} from "@/lib/admin/labels";
import { can, requirePagePermission } from "@/lib/authz";
import { formatLong, nightsBetween, todayInAlgiers } from "@/lib/dates";
import { formatDA } from "@/lib/format";
import { linkForReservation } from "@/lib/domain/guest-access";
import { getReservationMoney } from "@/lib/queries/admin/finance";
import { getReservationDetail } from "@/lib/queries/admin/reservations";

export const metadata = { title: "Réservation" };

const stamp = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Algiers",
});

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-ink-muted text-sm">{label}</dt>
      <dd className="text-accent-800 font-semibold">{children}</dd>
    </div>
  );
}

export default async function ReservationPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePagePermission("reservations.view");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const detail = await getReservationDetail(id);
  if (!detail) notFound();
  const { reservation: r, roomType } = detail;
  const nights = nightsBetween(r.checkIn, r.checkOut);
  // Money is owner only: fetched and rendered for the owner and nobody else.
  const money = can(user.role, "finances.manage")
    ? await getReservationMoney(r.id, r.quotedTotalDzd)
    : null;

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/admin/reservations" className="text-primary-700 font-semibold hover:underline">
          ← Réservations
        </Link>
      </p>
      <PageHeader
        title={r.reference}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <StatusBadge tone={reservationStatusTone[r.status]}>
              {reservationStatusLabel[r.status]}
            </StatusBadge>
            <span>{sourceLabel[r.source]}</span>
            <span>· reçue le {stamp.format(r.createdAt)}</span>
          </span>
        }
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_27rem]">
        <div className="grid gap-5">
          <Panel title="Client et séjour">
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <Fact label="Nom">{r.fullName}</Fact>
              <Fact label="Téléphone">
                <a
                  href={`tel:${r.phone.replace(/[^\d+]/g, "")}`}
                  className="text-primary-700 hover:underline"
                >
                  {r.phone}
                </a>
              </Fact>
              <Fact label="E-mail">
                {r.email ? (
                  <a
                    href={`mailto:${r.email}`}
                    className="text-primary-700 break-all hover:underline"
                  >
                    {r.email}
                  </a>
                ) : (
                  <span className="text-ink-muted font-normal">
                    Pas d’e-mail : aucun message automatique
                  </span>
                )}
              </Fact>
              <Fact label="Voyageurs">
                {r.adults} adulte(s){r.children > 0 ? `, ${r.children} enfant(s)` : ""}
              </Fact>
              <Fact label="Arrivée">{formatLong(r.checkIn)}</Fact>
              <Fact label="Départ">{formatLong(r.checkOut)}</Fact>
              <Fact label="Durée">
                {nights} nuit(s) · {r.roomsCount} chambre(s)
              </Fact>
              <Fact label="Type de chambre">
                {roomType?.name ?? (
                  <span className="font-normal text-[#8a5a00]">À choisir avant de confirmer</span>
                )}
              </Fact>
              <Fact label="Chambres attribuées">
                {detail.rooms.length > 0 ? (
                  detail.rooms.map((room) => room.number).join(", ")
                ) : (
                  <span className="text-ink-muted font-normal">Aucune</span>
                )}
              </Fact>
              <Fact label="Total">
                {r.quotedTotalDzd != null ? (
                  formatDA(r.quotedTotalDzd)
                ) : (
                  <span className="text-ink-muted font-normal">Fixé à la confirmation</span>
                )}
              </Fact>
            </dl>
            {r.message ? (
              <div className="mt-5 border-t border-[var(--a-line-soft)] pt-4">
                <p className="text-ink-muted text-sm">Message du client</p>
                <p className="mt-1 whitespace-pre-wrap">{r.message}</p>
              </div>
            ) : null}
            {r.internalNotes ? (
              <div className="mt-5 border-t border-[var(--a-line-soft)] pt-4">
                <p className="text-ink-muted text-sm">Notes internes</p>
                <p className="mt-1 whitespace-pre-wrap">{r.internalNotes}</p>
              </div>
            ) : null}
            {detail.pastRooms.length > 0 ? (
              <div className="mt-5 border-t border-[var(--a-line-soft)] pt-4">
                <p className="text-ink-muted text-sm">Chambres précédentes</p>
                <p className="mt-1">
                  {detail.pastRooms.map((p) => `${p.number} (du ${p.from} au ${p.to})`).join(", ")}
                </p>
              </div>
            ) : null}
          </Panel>

          {money ? (
            <PaymentsPanel
              reservationId={r.id}
              label={`${r.reference} · ${r.fullName}`}
              money={money}
              today={todayInAlgiers()}
              canReceive={!["declined", "cancelled"].includes(r.status)}
            />
          ) : null}

          {detail.guestNotes.length > 0 ? (
            <Panel title="Messages du client" description="Écrits depuis son lien « Mon séjour ».">
              <MarkNotesSeen
                reservationId={r.id}
                unread={detail.guestNotes.some((n) => n.unread)}
              />
              <ul className="grid gap-3">
                {detail.guestNotes.map((n) => (
                  <li
                    key={n.id}
                    className={`rounded-xl border px-4 py-3 ${n.unread ? "border-[#e8c97a] bg-[#fff8e5]" : "border-[var(--a-line-soft)]"}`}
                  >
                    <p className="break-words whitespace-pre-wrap">{n.note}</p>
                    <p className="text-ink-muted mt-1 text-sm">
                      {stamp.format(n.createdAt)}
                      {n.unread ? " · nouveau" : ""}
                    </p>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}

          <Panel
            title="Lien client"
            description="Pour envoyer le lien à la main (SMS, WhatsApp), surtout sans e-mail."
          >
            <GuestLinkPanel
              kind="reservation"
              id={r.id}
              initialUrl={linkForReservation(r)}
              phone={r.phone}
              guestName={r.fullName}
              canHandle={can(user.role, "reservations.handle")}
            />
          </Panel>

          <Panel
            title="Historique"
            description="Chaque changement est enregistré et ne peut pas être modifié."
          >
            <ol className="relative grid gap-4 border-l-2 border-[var(--a-line)] pl-5">
              {detail.events.map((event) => (
                <li key={event.id} className="relative">
                  <span
                    className="border-primary-500 absolute top-1.5 -left-[1.62rem] size-2.5 rounded-full border-2 bg-white"
                    aria-hidden="true"
                  />
                  <p className="text-accent-800 font-semibold">
                    {eventLabel(event.type)}
                    {event.fromStatus || event.toStatus ? (
                      <span className="text-ink font-normal">
                        {" : "}
                        {event.fromStatus
                          ? `${reservationStatusLabel[event.fromStatus as keyof typeof reservationStatusLabel] ?? event.fromStatus} → `
                          : ""}
                        {reservationStatusLabel[
                          event.toStatus as keyof typeof reservationStatusLabel
                        ] ?? event.toStatus}
                      </span>
                    ) : null}
                  </p>
                  {event.note ? <p className="text-ink whitespace-pre-wrap">{event.note}</p> : null}
                  <p className="text-ink-muted text-sm">
                    {stamp.format(event.createdAt)} · {event.actorName ?? "Système"}
                  </p>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <ReservationActions
          canHandle={can(user.role, "reservations.handle")}
          canNote={can(user.role, "reservations.notes")}
          reservation={{
            id: r.id,
            status: r.status,
            roomTypeId: r.roomTypeId,
            roomsCount: r.roomsCount,
            checkIn: r.checkIn,
            checkOut: r.checkOut,
            nights,
          }}
          roomTypes={detail.roomTypes}
          availability={detail.availability}
          assigned={detail.rooms.map((room) => ({ roomId: room.roomId, number: room.number }))}
          move={detail.move}
          allowedTransitions={detail.allowedTransitions}
          today={detail.today}
        />
      </div>
    </>
  );
}
