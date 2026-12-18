import { guestCopy } from "@/content/guest";
import { site } from "@/content/site";
import { formatHour, formatParkHours, formatSeason, type HotelHours } from "@/lib/hours";

const c = guestCopy.stay;

/** Address, contact and the hours the owner keeps in the settings (hotel_settings). */
export function PracticalInfo({ hours }: { hours: HotelHours }) {
  const a = site.contact;
  const rows: [string, string][] = [
    [c.reception, site.receptionHours],
    [c.checkIn, c.checkInFrom(formatHour(hours.checkIn))],
    [c.checkOut, c.checkOutBefore(formatHour(hours.checkOut))],
    [c.park, `${formatParkHours(hours.parkHours)}, ${formatSeason(hours.parkSeason)}`],
  ];
  return (
    <div className="grid gap-5">
      <address className="not-italic">
        <p className="text-ink-muted text-sm">{c.address}</p>
        <p className="font-medium">
          {a.streetAddress}, {a.postalCode} {a.locality}, {a.region}
        </p>
        <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
          <a
            className="text-primary-700 font-semibold underline-offset-4 hover:underline"
            href={a.phoneHref}
          >
            {a.phone}
          </a>
          <a
            className="text-primary-700 font-semibold break-all underline-offset-4 hover:underline"
            href={`mailto:${a.email}`}
          >
            {a.email}
          </a>
        </p>
      </address>
      <div>
        <h3 className="text-accent-800 text-sm font-semibold">{c.hoursTitle}</h3>
        <dl className="divide-sand-200 mt-1 divide-y">
          {rows.map(([label, value]) => (
            <div key={label} className="grid grid-cols-[7.5rem_1fr] gap-3 py-2">
              <dt className="text-ink-muted text-sm">{label}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
