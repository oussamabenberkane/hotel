"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { bookingSection, reservationPage } from "@/content/booking";
import { HOTEL_HOME } from "@/content/site";
import { Button } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import type { BookingRecap } from "@/lib/actions/booking";
import { formatMonth, formatWeekday, parseISO } from "@/lib/dates";
import { nightsBetween } from "@/lib/validation/booking";

const copy = bookingSection.success;

/** Delay for the staggered reveal, in CSS custom-property form. */
const step = (n: number) => ({ "--d": `${n * 90}ms` }) as CSSProperties;

/**
 * Confirmation screen. On desktop it fills the space under the header: reassurance
 * and the reference on the navy side, the stay and guest details on the light side.
 */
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
  const details: [string, string][] = [
    [copy.labels.name, recap.fullName],
    [copy.labels.phone, recap.phone],
    [copy.labels.email, recap.email],
    [copy.labels.guests, guests],
    ...(recap.roomName ? ([[copy.labels.room, recap.roomName]] as [string, string][]) : []),
  ];

  return (
    <div
      role="status"
      className="grid lg:min-h-[calc(100svh-4.5rem)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
    >
      <section className="bg-accent-900 on-dark relative flex flex-col justify-between gap-10 overflow-hidden px-5 py-10 text-white sm:px-10 lg:px-12 lg:py-12">
        {/* Soft tide lines behind the content. */}
        <svg
          aria-hidden="true"
          viewBox="0 0 400 400"
          preserveAspectRatio="xMidYMax slice"
          className="pointer-events-none absolute inset-0 size-full text-white/[0.06]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d="M-20 300c60-30 120 30 180 0s120-30 180 0 80 20 100 10" />
          <path d="M-20 335c60-30 120 30 180 0s120-30 180 0 80 20 100 10" />
          <path d="M-20 370c60-30 120 30 180 0s120-30 180 0 80 20 100 10" />
        </svg>

        <div className="relative">
          <span className="recap-check text-accent-900 relative grid size-16 place-items-center bg-lime-400">
            <span aria-hidden="true" className="recap-ring" />
            <svg
              viewBox="0 0 24 24"
              className="size-9"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
            >
              <path className="recap-tick" pathLength="1" d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </span>
          <h1
            ref={headingRef}
            tabIndex={-1}
            style={step(2)}
            className="recap-rise font-display mt-7 text-4xl leading-[1.05] font-medium outline-none sm:text-5xl lg:text-6xl"
          >
            {copy.title}
          </h1>
          <p style={step(3)} className="recap-rise text-foam/85 mt-4 max-w-md text-lg">
            {copy.body}
          </p>
        </div>

        <div className="relative">
          <p style={step(4)} className="recap-rise border-l-[3px] border-lime-400 pl-4">
            <span className="text-mist block text-sm">{copy.reference}</span>{" "}
            <span className="font-display block text-3xl font-medium tracking-wide tabular-nums">
              {recap.reference}
            </span>
          </p>

          {recap.stayPath ? (
            <div
              style={step(5)}
              className="recap-rise mt-8 border border-white/20 bg-white/[0.06] p-4"
            >
              <p className="font-semibold">{copy.link.title}</p>
              <p className="text-foam/85 mt-1 text-[0.9375rem]">{copy.link.body}</p>
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                <Button href={recap.stayPath} variant="sun" className="w-full">
                  {copy.link.open}
                </Button>
                <CopyButton
                  text={recap.stayPath}
                  label={copy.link.copy}
                  copiedLabel={copy.link.copied}
                  className="min-h-11 cursor-pointer border border-white/35 px-5 py-3 text-[0.9375rem] font-semibold text-white hover:border-white hover:bg-white/10"
                />
              </div>
            </div>
          ) : null}

          <h2 style={step(5)} className="recap-rise font-display mt-8 text-xl font-medium">
            {copy.next.title}
          </h2>
          <ol className="mt-3 space-y-3">
            {copy.next.steps.map((text, index) => (
              <li
                key={text}
                style={step(6 + index)}
                className="recap-rise text-foam/85 grid grid-cols-[1.75rem_1fr] items-baseline gap-2"
              >
                <span
                  aria-hidden="true"
                  className="grid size-7 place-items-center border border-lime-400/70 text-sm font-semibold text-lime-300"
                >
                  {index + 1}
                </span>
                <span>{text}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-surface flex flex-col justify-between gap-10 px-5 py-10 sm:px-10 lg:px-14 lg:py-12">
        <div className="flex flex-1 flex-col">
          <h2 style={step(1)} className="recap-rise text-accent-800 text-lg font-semibold">
            {copy.recap}
          </h2>

          <div
            style={step(2)}
            className="recap-rise shadow-float mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-4 bg-white px-5 py-8 sm:px-8 lg:flex-1"
          >
            <StayDay label={reservationPage.summary.arrival} date={recap.checkIn} />
            <div className="flex flex-col items-center gap-2">
              <span className="bg-accent-800 px-3 py-1.5 text-sm font-semibold whitespace-nowrap text-white">
                {reservationPage.nights(nights)}
              </span>
              <span
                aria-hidden="true"
                className="recap-line bg-primary-300 block h-0.5 w-16 sm:w-28 lg:w-20 xl:w-32"
              />
            </div>
            <StayDay
              label={reservationPage.summary.departure}
              date={recap.checkOut}
              align="right"
            />
          </div>

          <dl className="mt-8 grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {details.map(([term, detail], index) => (
              <div
                key={term}
                style={step(3 + index)}
                className="recap-rise border-sand-300 border-t pt-3"
              >
                <dt className="text-ink-muted text-sm">{term}</dt>
                <dd className="mt-0.5 text-lg font-medium break-words">{detail}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div style={step(8)} className="recap-rise flex flex-wrap items-center gap-3">
          <Button onClick={onReset}>{copy.newRequest}</Button>
          <Button href={HOTEL_HOME} variant="ghost">
            {copy.home}
          </Button>
        </div>
      </section>
    </div>
  );
}

function StayDay({
  label,
  date,
  align = "left",
}: {
  label: string;
  date: string;
  align?: "left" | "right";
}) {
  return (
    <div className={align === "right" ? "text-right" : undefined}>
      <p className="text-ink-muted text-sm">{label}</p>
      <p className="font-display text-accent-800 mt-1 text-6xl leading-none font-medium sm:text-7xl">
        {parseISO(date).d}
      </p>
      <p className="text-accent-800 mt-3 text-lg font-semibold first-letter:uppercase">
        {formatMonth(date)}
      </p>
      <p className="text-ink-muted text-base first-letter:uppercase">{formatWeekday(date)}</p>
    </div>
  );
}
