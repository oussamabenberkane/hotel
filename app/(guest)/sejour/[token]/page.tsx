import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { guestCopy, stayStatus } from "@/content/guest";
import { CancelAction, NoteForm } from "@/components/guest/GuestForms";
import { QuickActionsBar } from "@/components/guest/GuestChrome";
import { PracticalInfo } from "@/components/guest/PracticalInfo";
import { StatusTimeline } from "@/components/guest/StatusTimeline";
import { hashedClientIp } from "@/lib/client-ip";
import { formatLong, nightsBetween, todayInAlgiers } from "@/lib/dates";
import { findReservationByToken } from "@/lib/domain/guest-access";
import { canGuestCancelReservation, canGuestNote } from "@/lib/domain/guest-rules";
import { formatDA } from "@/lib/format";
import { formatHour } from "@/lib/hours";
import { getStayView } from "@/lib/queries/guest";

export const metadata: Metadata = { title: guestCopy.stay.metaTitle };
export const dynamic = "force-dynamic";

const c = guestCopy.stay;
const updated = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Algiers",
});
const noteStamp = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Algiers",
});

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="shadow-float bg-white p-5">
      <h2 className="font-display text-accent-800 mb-3 text-xl font-medium">{title}</h2>
      {children}
    </section>
  );
}

export default async function StayPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { row } = await findReservationByToken(token, { ipHash: await hashedClientIp() });
  if (!row) notFound();
  const view = await getStayView(row);
  const r = view.reservation;
  const status = stayStatus[r.status];
  const nights = nightsBetween(r.checkIn, r.checkOut);
  const today = todayInAlgiers();
  const canCancel = canGuestCancelReservation(r, today);
  const guests =
    `${r.adults} adulte${r.adults > 1 ? "s" : ""}` +
    (r.children > 0 ? `, ${r.children} enfant${r.children > 1 ? "s" : ""}` : "");
  const priced =
    r.quotedTotalDzd != null && ["confirmed", "checked_in", "checked_out"].includes(r.status);
  const bad = ["declined", "cancelled", "no_show"].includes(r.status);

  return (
    <div className="mx-auto grid w-full max-w-xl gap-4 px-4 pt-4 pb-32">
      <section className="on-dark bg-accent-900 relative overflow-hidden p-5 text-white">
        <p className="text-mist text-sm">{c.reference}</p>
        <p className="font-display text-[2rem] leading-tight font-medium tracking-wide tabular-nums">
          {r.reference}
        </p>
        <p
          className={`mt-3 inline-block px-3 py-1 text-sm font-bold ${bad ? "bg-[#fecdca] text-[#7a271a]" : "text-accent-900 bg-lime-400"}`}
        >
          {status.label}
        </p>
        <p className="text-foam/90 mt-3">{status.message}</p>
        <p className="text-mist mt-3 text-sm">Bonjour {r.fullName}.</p>
      </section>

      <Card title={guestCopy.stay.timeline}>
        <StatusTimeline status={r.status} reached={view.reached} />
      </Card>

      <Card title={c.sectionStay}>
        <dl className="grid gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <dt className="text-ink-muted text-sm">{c.arrival}</dt>
              <dd className="text-accent-800 font-semibold first-letter:uppercase">
                {formatLong(r.checkIn)}
              </dd>
              <dd className="text-ink-muted text-sm">
                {c.checkInFrom(formatHour(view.hours.checkIn))}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted text-sm">{c.departure}</dt>
              <dd className="text-accent-800 font-semibold first-letter:uppercase">
                {formatLong(r.checkOut)}
              </dd>
              <dd className="text-ink-muted text-sm">
                {c.checkOutBefore(formatHour(view.hours.checkOut))}
              </dd>
            </div>
          </div>
          <div className="divide-sand-200 border-sand-200 divide-y border-t">
            <Row label="Durée" value={c.nights(nights)} />
            <Row label={c.guests} value={guests} />
            <Row
              label={c.room}
              value={`${view.roomTypeName ?? c.roomNone}${r.roomsCount > 1 ? ` × ${r.roomsCount}` : ""}`}
            />
            {r.status === "checked_in" && view.assignedRooms.length > 0 ? (
              <Row label={c.assigned} value={`Chambre ${view.assignedRooms.join(", ")}`} strong />
            ) : null}
            <Row
              label={c.price}
              value={priced ? formatDA(r.quotedTotalDzd as number) : c.priceAwaiting}
              strong={priced}
            />
          </div>
          {!bad && r.status !== "checked_out" ? (
            <p className="bg-primary-50 text-primary-800 px-4 py-3 text-[0.9375rem] font-medium">
              {c.payment}
            </p>
          ) : null}
        </dl>
      </Card>

      <Card title={c.infoTitle}>
        <PracticalInfo hours={view.hours} />
      </Card>

      {canGuestNote(r.status) ? (
        <Card title={c.messageTitle}>
          <p className="text-ink-muted mb-3 text-[0.9375rem]">{c.messageHelp}</p>
          <NoteForm token={token} />
          {view.notes.length > 0 ? (
            <div className="border-sand-200 mt-5 border-t pt-4">
              <h3 className="text-accent-800 text-sm font-semibold">{c.messagesSent}</h3>
              <ul className="mt-2 grid gap-3">
                {view.notes.map((n) => (
                  <li key={n.id} className="bg-surface px-3 py-2">
                    <p className="break-words whitespace-pre-wrap">{n.text}</p>
                    <p className="text-ink-muted text-sm">{noteStamp.format(new Date(n.at))}</p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>
      ) : null}

      {canCancel ? (
        <section className="shadow-float bg-white p-5">
          <CancelAction token={token} kind="stay" />
        </section>
      ) : r.status === "confirmed" ? (
        <p className="text-ink-muted px-1 text-center text-sm">{c.cancelLocked}</p>
      ) : null}

      <p className="text-ink-muted text-center text-sm">{c.updated(updated.format(new Date()))}</p>
      <QuickActionsBar />
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-3 py-2.5">
      <dt className="text-ink-muted text-sm">{label}</dt>
      <dd className={strong ? "text-accent-800 font-bold" : "font-medium"}>{value}</dd>
    </div>
  );
}
