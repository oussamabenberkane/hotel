"use client";

import { useRef, useState, useTransition } from "react";
import { bookingSection, reservationPage } from "@/content/booking";
import type { Room } from "@/content/rooms";
import { ctas } from "@/content/site";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Field } from "@/components/ui/Field";
import { Stepper } from "@/components/ui/Stepper";
import { submitBookingRequest, type BookingRecap } from "@/lib/actions/booking";
import { firstBlockedNight, type BlockedRange } from "@/lib/availability";
import { formatShort } from "@/lib/dates";
import { formatDA } from "@/lib/format";
import type { ReservationPrefill } from "@/lib/reservation-params";
import {
  bookingSchema,
  fieldErrorsFromZod,
  nightsBetween,
  type BookingFieldErrors,
} from "@/lib/validation/booking";
import { RangeCalendar, type DateRange } from "./RangeCalendar";
import { ReservationRecap } from "./ReservationRecap";

const copy = bookingSection;
const page = reservationPage;

type Props = {
  rooms: Room[];
  blocked: BlockedRange[];
  degraded: boolean;
  today: string;
  maxDate: string;
  prefill: ReservationPrefill;
};

type Values = ReservationPrefill & {
  fullName: string;
  email: string;
  phone: string;
  message: string;
};

export function ReservationExperience({
  rooms,
  blocked,
  degraded,
  today,
  maxDate,
  prefill,
}: Props) {
  const [values, setValues] = useState<Values>({
    ...prefill,
    fullName: "",
    email: "",
    phone: "",
    message: "",
  });
  const [errors, setErrors] = useState<BookingFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [recap, setRecap] = useState<BookingRecap | null>(null);
  const [pending, startTransition] = useTransition();
  /** Phones only: the request is split in three steps (dates, travellers, contact). */
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const honeypot = useRef<HTMLInputElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const isPhone = () => window.matchMedia("(max-width: 1023.98px)").matches;
  const hide = (n: 1 | 2 | 3) => (step === n ? "" : "max-lg:hidden");

  function goTo(next: 1 | 2 | 3) {
    setStep(next);
    window.scrollTo({ top: 0 });
  }

  const update = (patch: Partial<Values>) => setValues((current) => ({ ...current, ...patch }));
  const describe = (field: keyof BookingFieldErrors) =>
    errors[field]
      ? { "aria-invalid": true as const, "aria-describedby": `res-${field}-error` }
      : {};

  const nights =
    values.checkIn && values.checkOut ? nightsBetween(values.checkIn, values.checkOut) : 0;
  const room = rooms.find((r) => r.slug === values.roomType);
  const nightly = room?.fromPrice ?? Math.min(...rooms.map((r) => r.fromPrice));
  const total = nights * nightly;

  function setNativeDates(checkIn: string, checkOut: string) {
    const out = checkOut && checkIn && checkOut <= checkIn ? "" : checkOut;
    setDates({ checkIn, checkOut: out });
    if (checkIn && out && firstBlockedNight(checkIn, out, blocked)) {
      setErrors((current) => ({ ...current, checkOut: page.errors.blocked }));
    }
  }

  function setDates({ checkIn, checkOut }: DateRange) {
    update({ checkIn, checkOut });
    setErrors((current) => {
      const next = { ...current };
      delete next.checkIn;
      delete next.checkOut;
      return next;
    });
  }

  function focusFirstInvalid(fieldErrors: BookingFieldErrors) {
    const order = [
      "checkIn",
      "checkOut",
      "fullName",
      "email",
      "phone",
      "adults",
      "children",
      "roomType",
      "message",
    ] as const;
    const first = order.find((key) => fieldErrors[key]);
    const stepOf = (key?: (typeof order)[number]): 1 | 2 | 3 =>
      key === "checkIn" || key === "checkOut"
        ? 1
        : key === "adults" || key === "children" || key === "roomType"
          ? 2
          : 3;
    if (first && isPhone()) setStep(stepOf(first));
    // Wait for the step to render before moving the focus into it.
    requestAnimationFrame(() => {
      if (first === "checkIn" || first === "checkOut") {
        document.querySelector<HTMLElement>('[data-cal-tab="true"]')?.focus();
      } else if (first) {
        document.getElementById(`res-${first}`)?.focus();
      } else {
        alertRef.current?.focus();
      }
    });
  }

  function payload() {
    return {
      ...values,
      roomType: values.roomType || undefined,
      message: values.message || undefined,
    };
  }

  /** Validates only the fields of the current step (phones), then moves on. */
  function next() {
    setFormError(null);
    const parsed = bookingSchema.safeParse(payload());
    const all: BookingFieldErrors = parsed.success ? {} : fieldErrorsFromZod(parsed.error);
    const mine: BookingFieldErrors = {};
    if (step === 1) {
      if (!values.checkIn) mine.checkIn = page.errors.pickArrival;
      else if (!values.checkOut) mine.checkOut = page.errors.pickDeparture;
      else if (firstBlockedNight(values.checkIn, values.checkOut, blocked)) {
        mine.checkOut = page.errors.blocked;
      } else {
        if (all.checkIn) mine.checkIn = all.checkIn;
        if (all.checkOut) mine.checkOut = all.checkOut;
      }
    } else {
      for (const key of ["adults", "children", "roomType"] as const) {
        if (all[key]) mine[key] = all[key];
      }
    }
    if (Object.keys(mine).length > 0) {
      setErrors((current) => ({ ...current, ...mine }));
      setFormError(copy.fixErrors);
      focusFirstInvalid(mine);
      return;
    }
    goTo(step === 1 ? 2 : 3);
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPhone() && step < 3) {
      next();
      return;
    }
    setFormError(null);

    const parsed = bookingSchema.safeParse(payload());
    const fieldErrors: BookingFieldErrors = parsed.success ? {} : fieldErrorsFromZod(parsed.error);
    if (!values.checkIn) fieldErrors.checkIn = page.errors.pickArrival;
    else if (!values.checkOut) fieldErrors.checkOut = page.errors.pickDeparture;
    else if (firstBlockedNight(values.checkIn, values.checkOut, blocked)) {
      fieldErrors.checkOut = page.errors.blocked;
    }
    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      setFormError(copy.fixErrors);
      focusFirstInvalid(fieldErrors);
      return;
    }
    setErrors({});

    startTransition(async () => {
      try {
        const result = await submitBookingRequest(payload(), honeypot.current?.value ?? "");
        if (result.ok) {
          setRecap(result.recap);
          return;
        }
        setErrors(result.fieldErrors ?? {});
        setFormError(result.message);
        focusFirstInvalid(result.fieldErrors ?? {});
      } catch {
        setFormError(copy.genericError);
        alertRef.current?.focus();
      }
    });
  }

  if (recap) {
    return (
      <div className="bg-surface">
        <ReservationRecap
          recap={recap}
          onReset={() => {
            setRecap(null);
            update({ checkIn: "", checkOut: "", message: "" });
          }}
        />
      </div>
    );
  }

  return (
    <div className="bg-surface">
      {/* On desktop the two columns fill the screen under the header, so the footer starts below the fold. */}
      <Container className="flex flex-col pt-4 pb-5 lg:min-h-[calc(100svh-4.5rem)] lg:py-4">
        <div className="grid flex-1 gap-6 lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-8">
          <div className={`min-w-0 flex-col lg:flex ${step === 1 ? "flex" : "max-lg:hidden"}`}>
            <StepHeader
              step={step}
              onBack={step > 1 ? () => goTo((step - 1) as 1 | 2) : undefined}
            />
            <h1 className="font-display text-accent-800 text-[2rem] leading-tight font-medium tracking-tight sm:text-4xl">
              {page.title}
            </h1>
            <p className="text-ink-muted mt-1.5 max-w-xl text-base">{page.intro}</p>

            {/* Phones: the system date pickers, kept in sync with the calendar below. */}
            <div className="mt-4 grid grid-cols-2 gap-3 lg:hidden">
              <Field
                id="res-checkIn-native"
                label={copy.fields.checkIn.label}
                error={errors.checkIn}
              >
                <input
                  id="res-checkIn-native"
                  type="date"
                  className="field"
                  min={today}
                  max={maxDate}
                  value={values.checkIn}
                  onChange={(e) => setNativeDates(e.target.value, values.checkOut)}
                />
              </Field>
              <Field
                id="res-checkOut-native"
                label={copy.fields.checkOut.label}
                error={errors.checkOut}
              >
                <input
                  id="res-checkOut-native"
                  type="date"
                  className="field"
                  min={values.checkIn || today}
                  max={maxDate}
                  value={values.checkOut}
                  onChange={(e) => setNativeDates(values.checkIn, e.target.value)}
                />
              </Field>
            </div>

            <div className="shadow-float mt-4 flex-1 bg-white p-4 sm:p-6">
              <RangeCalendar
                value={{ checkIn: values.checkIn, checkOut: values.checkOut }}
                onChange={setDates}
                blocked={blocked}
                today={today}
                maxDate={maxDate}
                degraded={degraded}
                error={errors.checkIn ?? errors.checkOut}
              />
            </div>
          </div>

          {step > 1 ? (
            <div className="lg:hidden">
              <StepHeader step={step} onBack={() => goTo((step - 1) as 1 | 2)} />
            </div>
          ) : null}
          <form
            id="reservation-form"
            onSubmit={onSubmit}
            noValidate
            aria-busy={pending}
            aria-label={page.summary.title}
            className={`shadow-float flex-col bg-white lg:flex ${step === 1 ? "max-lg:hidden" : "flex"}`}
          >
            <div className="bg-accent-800 on-dark px-5 py-4 text-white [@media(max-height:820px)]:py-3">
              <div className="grid grid-cols-2 gap-3">
                <StayDate label={page.summary.arrival} date={values.checkIn} />
                <StayDate label={page.summary.departure} date={values.checkOut} align="right" />
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-3 border-t border-dashed border-white/30 pt-2.5">
                <div id="res-total-label" className="min-w-0">
                  <p className="text-sm font-semibold">
                    {nights > 0
                      ? `${page.summary.total} · ${page.nights(nights)}`
                      : page.summary.total}
                  </p>
                  <p className="text-primary-100 text-xs leading-snug">
                    {nights > 0 ? page.summary.totalNote : page.summary.totalEmpty}
                  </p>
                </div>
                <p
                  aria-labelledby="res-total-label"
                  className="font-display shrink-0 text-right text-3xl leading-none font-medium"
                >
                  {nights > 0 ? (
                    <>
                      {values.roomType ? null : (
                        <span className="text-primary-100 mr-1.5 font-sans text-sm font-normal">
                          {page.summary.totalFrom}
                        </span>
                      )}
                      {formatDA(total)}
                    </>
                  ) : (
                    "—"
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-1 flex-col gap-2.5 px-5 py-4">
              {formError ? (
                <div
                  ref={alertRef}
                  tabIndex={-1}
                  role="alert"
                  className="border border-[#b42318]/30 bg-[#fef3f2] px-4 py-2.5 text-[0.9375rem] font-medium text-[#912018]"
                >
                  {formError}
                </div>
              ) : null}
              <div className="grid flex-1 grid-cols-2 content-start gap-x-3 gap-y-3.5 lg:grid-rows-[repeat(4,auto)_minmax(0,1fr)_auto] [@media(max-height:820px)]:gap-y-2.5">
                <div className={`contents ${hide(2)}`}>
                  <Stepper
                    id="res-adults"
                    label={copy.fields.adults.label}
                    noun="adulte"
                    min={1}
                    max={10}
                    value={values.adults}
                    onChange={(adults) => update({ adults })}
                    error={errors.adults}
                  />
                  <Stepper
                    id="res-children"
                    label={copy.fields.children.label}
                    noun="enfant"
                    min={0}
                    max={10}
                    value={values.children}
                    onChange={(children) => update({ children })}
                    error={errors.children}
                  />

                  <Field
                    id="res-roomType"
                    label={copy.fields.roomType.label}
                    optional={copy.fields.roomType.optional}
                    error={errors.roomType}
                    className="col-span-2"
                  >
                    <select
                      id="res-roomType"
                      className="field !min-h-12 !py-2 [@media(max-height:820px)]:!min-h-11"
                      value={values.roomType}
                      onChange={(e) => update({ roomType: e.target.value })}
                      {...describe("roomType")}
                    >
                      <option value="">{copy.fields.roomType.any}</option>
                      {rooms.map((r) => (
                        <option key={r.slug} value={r.slug}>
                          {r.name} · {formatDA(r.fromPrice)}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>

                <div className={`contents ${hide(3)}`}>
                  <Field
                    id="res-fullName"
                    label={copy.fields.fullName.label}
                    error={errors.fullName}
                  >
                    <input
                      id="res-fullName"
                      className="field !min-h-12 !py-2 [@media(max-height:820px)]:!min-h-11"
                      autoComplete="name"
                      placeholder={copy.fields.fullName.placeholder}
                      value={values.fullName}
                      onChange={(e) => update({ fullName: e.target.value })}
                      {...describe("fullName")}
                    />
                  </Field>
                  <Field id="res-phone" label={copy.fields.phone.label} error={errors.phone}>
                    <input
                      id="res-phone"
                      type="tel"
                      className="field !min-h-12 !py-2 [@media(max-height:820px)]:!min-h-11"
                      autoComplete="tel"
                      inputMode="tel"
                      placeholder={copy.fields.phone.placeholder}
                      value={values.phone}
                      onChange={(e) => update({ phone: e.target.value })}
                      {...describe("phone")}
                    />
                  </Field>
                  <Field
                    id="res-email"
                    label={copy.fields.email.label}
                    error={errors.email}
                    className="col-span-2"
                  >
                    <input
                      id="res-email"
                      type="email"
                      className="field !min-h-12 !py-2 [@media(max-height:820px)]:!min-h-11"
                      autoComplete="email"
                      inputMode="email"
                      placeholder={copy.fields.email.placeholder}
                      value={values.email}
                      onChange={(e) => update({ email: e.target.value })}
                      {...describe("email")}
                    />
                  </Field>
                  <Field
                    id="res-message"
                    label={copy.fields.message.label}
                    optional={copy.fields.message.optional}
                    error={errors.message}
                    className="col-span-2 flex min-h-0 flex-col"
                  >
                    <textarea
                      id="res-message"
                      rows={2}
                      className="field min-h-16 flex-1 resize-none !py-2"
                      placeholder={copy.fields.message.placeholder}
                      value={values.message}
                      onChange={(e) => update({ message: e.target.value })}
                      {...describe("message")}
                    />
                  </Field>
                </div>

                {/* Honeypot: invisible to people, tempting to bots. */}
                <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                  <label htmlFor="res-website">Ne pas remplir</label>
                  <input
                    ref={honeypot}
                    id="res-website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                  />
                </div>

                <Button
                  type="submit"
                  size="lg"
                  disabled={pending}
                  className="col-span-2 mt-1 hidden w-full lg:inline-flex"
                >
                  {pending ? copy.submitting : ctas.primary}
                </Button>
              </div>
            </div>
          </form>
        </div>
      </Container>

      {/* Mobile: nights, total and the submit button stay in reach while filling the form. */}
      <div className="border-primary-100 sticky bottom-0 z-30 border-t bg-white/95 px-5 py-3 shadow-[0_-8px_24px_-12px_rgb(10_46_77/0.25)] backdrop-blur-sm lg:hidden">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-4">
          <p className="text-accent-800 min-w-0 leading-tight">
            {nights > 0 ? (
              <>
                <span className="text-ink-muted block text-sm">
                  {page.nights(nights)} · {values.roomType ? "total" : "dès"}
                </span>
                <span className="font-display text-2xl font-medium">{formatDA(total)}</span>
              </>
            ) : (
              <span className="text-sm font-semibold">{page.mobileBar.empty}</span>
            )}
          </p>
          {step < 3 ? (
            <Button type="button" size="lg" onClick={next} className="shrink-0">
              {page.mobileBar.next}
            </Button>
          ) : (
            <Button
              type="submit"
              form="reservation-form"
              size="lg"
              disabled={pending}
              className="shrink-0"
            >
              {pending ? copy.submitting : ctas.primary}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function StayDate({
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
      <p className="text-primary-100 text-sm">{label}</p>
      <p className="font-display text-[1.75rem] leading-tight font-medium">
        {date ? formatShort(date) : <span className="text-primary-200">{page.summary.toPick}</span>}
      </p>
    </div>
  );
}

const STEP_NAMES = ["Dates", "Voyageurs", "Coordonnées"] as const;

/** Phones only: where you are in the three steps, with a way back. */
function StepHeader({ step, onBack }: { step: 1 | 2 | 3; onBack?: () => void }) {
  return (
    <div className="mb-4 lg:hidden">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <p className="text-accent-800 font-semibold">
          Étape {step} sur 3 · {STEP_NAMES[step - 1]}
        </p>
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="text-primary-700 min-h-11 cursor-pointer px-2 font-semibold"
          >
            ← Retour
          </button>
        ) : null}
      </div>
      <div
        role="progressbar"
        aria-label="Progression de la demande"
        aria-valuemin={1}
        aria-valuemax={3}
        aria-valuenow={step}
        aria-valuetext={`Étape ${step} sur 3`}
        className="mt-1 grid grid-cols-3 gap-1.5"
      >
        {[1, 2, 3].map((n) => (
          <span key={n} className={`h-1.5 ${n <= step ? "bg-accent-800" : "bg-sand-300"}`} />
        ))}
      </div>
    </div>
  );
}
