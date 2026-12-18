import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { guestCopy, ticketStatus } from "@/content/guest";
import { site } from "@/content/site";
import { QuickActionsBar } from "@/components/guest/GuestChrome";
import { CancelAction } from "@/components/guest/GuestForms";
import { Qr } from "@/components/guest/Qr";
import { hashedClientIp } from "@/lib/client-ip";
import { formatLong, todayInAlgiers } from "@/lib/dates";
import { findDayPassByToken, linkForDayPass } from "@/lib/domain/guest-access";
import { canGuestCancelDayPass } from "@/lib/domain/guest-rules";
import { formatDA } from "@/lib/format";
import { formatParkHours, formatSeason } from "@/lib/hours";
import { getTicketView } from "@/lib/queries/guest";

export const metadata: Metadata = { title: guestCopy.ticket.metaTitle };
export const dynamic = "force-dynamic";

const c = guestCopy.ticket;
const updated = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Algiers",
});

export default async function TicketPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { row } = await findDayPassByToken(token, { ipHash: await hashedClientIp() });
  if (!row) notFound();
  const { dayPass: d, hours } = await getTicketView(row);
  const status = ticketStatus[d.status];
  const link = linkForDayPass(row);
  const live = d.status === "confirmed";
  const bad = d.status === "declined" || d.status === "cancelled";
  const guests =
    `${d.adults} adulte${d.adults > 1 ? "s" : ""}` +
    (d.children > 0 ? `, ${d.children} enfant${d.children > 1 ? "s" : ""}` : "");

  return (
    <div className="mx-auto grid w-full max-w-xl gap-4 px-4 pt-4 pb-32">
      <section className="on-dark bg-accent-900 p-5 text-center text-white">
        <p
          className={`inline-block px-3 py-1 text-sm font-bold ${bad ? "bg-[#fecdca] text-[#7a271a]" : d.status === "used" ? "bg-white/20 text-white" : "text-accent-900 bg-lime-400"}`}
        >
          {status.label}
        </p>
        <p className="text-mist mt-4 text-sm">{c.reference}</p>
        <p
          aria-label={`Référence ${d.reference}`}
          className="font-display text-[2.25rem] leading-tight font-medium tracking-wider break-all tabular-nums sm:text-5xl"
        >
          {d.reference}
        </p>
        <p className="text-foam/90 mt-3">{status.message}</p>
      </section>

      {live && link ? (
        <section className="shadow-float bg-white px-5 py-6 text-center">
          <Qr value={link} label={c.qrLabel} />
          <p className="text-accent-800 mt-4 font-semibold">{c.qrHelp}</p>
        </section>
      ) : d.status === "pending" ? (
        <p className="bg-primary-50 text-primary-800 px-4 py-3 font-medium">{c.pendingNote}</p>
      ) : null}

      <section className="shadow-float bg-white p-5">
        <dl className="divide-sand-200 divide-y">
          <div className="grid grid-cols-[7.5rem_1fr] gap-3 py-2.5">
            <dt className="text-ink-muted text-sm">{c.date}</dt>
            <dd className="text-accent-800 font-bold first-letter:uppercase">
              {formatLong(d.visitDate)}
            </dd>
          </div>
          <div className="grid grid-cols-[7.5rem_1fr] gap-3 py-2.5">
            <dt className="text-ink-muted text-sm">{c.guests}</dt>
            <dd className="font-medium">{guests}</dd>
          </div>
          <div className="grid grid-cols-[7.5rem_1fr] gap-3 py-2.5">
            <dt className="text-ink-muted text-sm">{c.total}</dt>
            <dd className="font-medium">{formatDA(d.estimatedTotalDzd)}</dd>
          </div>
          <div className="grid grid-cols-[7.5rem_1fr] gap-3 py-2.5">
            <dt className="text-ink-muted text-sm">{c.hours}</dt>
            <dd className="font-medium">
              {formatParkHours(hours.parkHours)}
              <span className="text-ink-muted block text-sm">{formatSeason(hours.parkSeason)}</span>
            </dd>
          </div>
        </dl>
        {!bad ? (
          <p className="bg-primary-50 text-primary-800 mt-3 px-4 py-3 text-[0.9375rem] font-medium">
            {c.payment}
          </p>
        ) : null}
        <p className="text-ink-muted mt-3 text-sm">
          {site.contact.streetAddress}, {site.contact.locality}
        </p>
      </section>

      {live ? <p className="text-ink-muted px-1 text-center text-sm">{c.offline}</p> : null}

      {canGuestCancelDayPass(d, todayInAlgiers()) ? (
        <section className="shadow-float bg-white p-5">
          <CancelAction token={token} kind="ticket" />
        </section>
      ) : null}

      <p className="text-ink-muted text-center text-sm">
        {guestCopy.stay.updated(updated.format(new Date()))}
      </p>
      <QuickActionsBar />
    </div>
  );
}
