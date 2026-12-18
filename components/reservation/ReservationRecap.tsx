"use client";

import { useEffect, useRef } from "react";
import { bookingSection, reservationPage } from "@/content/booking";
import { Button } from "@/components/ui/Button";
import { CheckIcon } from "@/components/ui/icons";
import type { BookingRecap } from "@/lib/actions/booking";
import { formatDay } from "@/lib/dates";
import { nightsBetween } from "@/lib/validation/booking";

const copy = bookingSection.success;

export function ReservationRecap({ recap, onReset }: { recap: BookingRecap; onReset: () => void }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, []);

  const nights = nightsBetween(recap.checkIn, recap.checkOut);
  const guests =
    `${recap.adults} adulte${recap.adults > 1 ? "s" : ""}` +
    (recap.children > 0 ? `, ${recap.children} enfant${recap.children > 1 ? "s" : ""}` : "");
  const rows: [string, string][] = [
    [copy.labels.name, recap.fullName],
    [copy.labels.email, recap.email],
    [copy.labels.phone, recap.phone],
    [
      copy.labels.stay,
      `Du ${formatDay(recap.checkIn)} au ${formatDay(recap.checkOut)} (${reservationPage.nights(nights)})`,
    ],
    [copy.labels.guests, guests],
    ...(recap.roomName ? ([[copy.labels.room, recap.roomName]] as [string, string][]) : []),
  ];

  return (
    <div
      role="status"
      className="shadow-float mx-auto max-w-2xl bg-white p-6 sm:p-9"
    >
      <span className="bg-primary-100 text-primary-700 grid size-14 place-items-center">
        <CheckIcon className="size-7" />
      </span>
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="font-display text-accent-800 mt-5 text-3xl font-medium outline-none"
      >
        {copy.title}
      </h1>
      <p className="text-ink-muted mt-3 max-w-prose">{copy.body}</p>
      <h2 className="text-accent-800 mt-8 text-sm font-semibold">
        {copy.recap}
        <span className="text-ink-muted ml-2 font-normal">
          {copy.reference} {recap.reference}
        </span>
      </h2>
      <dl className="divide-sand-200 border-sand-200 mt-3 divide-y border">
        {rows.map(([term, detail]) => (
          <div key={term} className="grid gap-1 px-4 py-3 sm:grid-cols-[9rem_1fr] sm:gap-4">
            <dt className="text-ink-muted text-sm">{term}</dt>
            <dd className="font-medium break-words">{detail}</dd>
          </div>
        ))}
      </dl>
      <Button variant="secondary" className="mt-8" onClick={onReset}>
        {copy.newRequest}
      </Button>
    </div>
  );
}
