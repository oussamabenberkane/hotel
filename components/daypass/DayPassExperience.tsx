"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import { Field } from "@/components/ui/Field";
import { CheckIcon } from "@/components/ui/icons";
import { Stepper } from "@/components/ui/Stepper";
import { park, ticketsPage } from "@/content/park";
import { HOTEL_HOME } from "@/content/site";
import { submitDayPassRequest, type DayPassRecap } from "@/lib/actions/day-pass";
import { formatDay, formatDayMonth } from "@/lib/dates";
import { estimateDayPassTotal, type DayPassPrices } from "@/lib/domain/pricing";
import type { ParkSeason } from "@/lib/domain/park";
import { formatDA } from "@/lib/format";
import {
  dayPassFieldErrors,
  dayPassSchema,
  type DayPassFieldErrors,
} from "@/lib/validation/day-pass";

const copy = ticketsPage;
const form = ticketsPage.form;

type Values = {
  fullName: string;
  email: string;
  phone: string;
  visitDate: string;
  adults: number;
  children: number;
  message: string;
};

export function DayPassExperience({
  prices,
  season,
  today,
  maxDate,
}: {
  prices: DayPassPrices;
  season: ParkSeason;
  today: string;
  maxDate: string;
}) {
  const [values, setValues] = useState<Values>({
    fullName: "",
    email: "",
    phone: "",
    visitDate: "",
    adults: 2,
    children: 0,
    message: "",
  });
  const [errors, setErrors] = useState<DayPassFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [recap, setRecap] = useState<DayPassRecap | null>(null);
  const [pending, startTransition] = useTransition();
  const honeypot = useRef<HTMLInputElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);

  const update = (patch: Partial<Values>) => setValues((current) => ({ ...current, ...patch }));
  const describe = (field: keyof DayPassFieldErrors) =>
    errors[field] ? { "aria-invalid": true as const, "aria-describedby": `dp-${field}-error` } : {};

  const estimate =
    Number.isFinite(values.adults) && Number.isFinite(values.children)
      ? estimateDayPassTotal(prices, values.adults, values.children)
      : 0;

  function payload() {
    return { ...values, message: values.message || undefined };
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const parsed = dayPassSchema.safeParse(payload());
    if (!parsed.success) {
      const fieldErrors = dayPassFieldErrors(parsed.error);
      setErrors(fieldErrors);
      setFormError(form.fixErrors);
      const first = (
        ["fullName", "email", "phone", "visitDate", "adults", "children", "message"] as const
      ).find((key) => fieldErrors[key]);
      if (first) document.getElementById(`dp-${first}`)?.focus();
      return;
    }
    setErrors({});
    startTransition(async () => {
      try {
        const result = await submitDayPassRequest(payload(), honeypot.current?.value ?? "");
        if (result.ok) {
          setRecap(result.recap);
          return;
        }
        setErrors(result.fieldErrors ?? {});
        setFormError(result.message);
        alertRef.current?.focus();
      } catch {
        setFormError(form.genericError);
        alertRef.current?.focus();
      }
    });
  }

  if (recap) {
    return (
      <Recap
        recap={recap}
        onReset={() => {
          setRecap(null);
          update({ visitDate: "", message: "" });
        }}
      />
    );
  }

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-14">
      <div>
        <h1 className="font-display text-accent-800 max-w-2xl text-4xl font-medium text-balance sm:text-5xl">
          {copy.title}
        </h1>
        <p className="text-ink-muted mt-5 max-w-prose text-lg">{copy.intro}</p>

        <h2 className="text-accent-800 mt-10 text-sm font-semibold">{copy.priceTitle}</h2>
        <ul className="divide-sand-300 border-sand-300 mt-2 max-w-md divide-y divide-dashed border-y border-dashed">
          {park.passes.map((pass) => (
            <li key={pass.id} className="flex items-baseline justify-between gap-4 py-4">
              <span>
                <span className="block font-semibold">{pass.label}</span>
                <span className="text-ink-muted text-sm">{pass.detail}</span>
              </span>
              <span className="font-display text-accent-800 text-2xl font-medium">
                {formatDA(prices[pass.id])}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-ink-muted mt-3 max-w-md text-sm">{copy.familyNote}</p>
        <p className="text-ink-muted mt-1 max-w-md text-sm">
          {form.season(
            formatDayMonth(`2000-${season.open}`),
            formatDayMonth(`2000-${season.close}`),
          )}
        </p>
        <div className="mt-8">
          <Button href={HOTEL_HOME} variant="secondary">
            {copy.back}
          </Button>
        </div>
      </div>

      <form
        onSubmit={onSubmit}
        noValidate
        aria-busy={pending}
        aria-label={copy.title}
        className="shadow-float bg-white"
      >
        <div className="bg-accent-800 on-dark flex items-center justify-between gap-3 px-5 py-3.5 text-white">
          <div className="min-w-0">
            <p className="text-sm font-semibold">{form.estimate}</p>
            <p className="text-primary-100 text-xs leading-snug">{form.estimateNote}</p>
          </div>
          <p className="font-display shrink-0 text-3xl leading-none font-medium">
            {formatDA(estimate)}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-3 px-5 py-4">
          {formError ? (
            <div
              ref={alertRef}
              tabIndex={-1}
              role="alert"
              className="col-span-2 border border-[#b42318]/30 bg-[#fef3f2] px-4 py-2.5 text-[0.9375rem] font-medium text-[#912018]"
            >
              {formError}
            </div>
          ) : null}

          <Field
            id="dp-visitDate"
            label={form.fields.visitDate.label}
            error={errors.visitDate}
            className="col-span-2"
          >
            <input
              id="dp-visitDate"
              type="date"
              className="field !min-h-11 !py-2"
              min={today}
              max={maxDate}
              value={values.visitDate}
              onChange={(e) => update({ visitDate: e.target.value })}
              {...describe("visitDate")}
            />
          </Field>

          <Stepper
            id="dp-adults"
            label={form.fields.adults.label}
            noun="adulte"
            min={1}
            max={30}
            value={values.adults}
            onChange={(adults) => update({ adults })}
            error={errors.adults}
          />
          <Stepper
            id="dp-children"
            label={form.fields.children.label}
            noun="enfant"
            min={0}
            max={30}
            value={values.children}
            onChange={(children) => update({ children })}
            error={errors.children}
          />

          <Field id="dp-fullName" label={form.fields.fullName.label} error={errors.fullName}>
            <input
              id="dp-fullName"
              className="field !min-h-11 !py-2"
              autoComplete="name"
              placeholder={form.fields.fullName.placeholder}
              value={values.fullName}
              onChange={(e) => update({ fullName: e.target.value })}
              {...describe("fullName")}
            />
          </Field>
          <Field id="dp-phone" label={form.fields.phone.label} error={errors.phone}>
            <input
              id="dp-phone"
              type="tel"
              className="field !min-h-11 !py-2"
              autoComplete="tel"
              inputMode="tel"
              placeholder={form.fields.phone.placeholder}
              value={values.phone}
              onChange={(e) => update({ phone: e.target.value })}
              {...describe("phone")}
            />
          </Field>
          <Field
            id="dp-email"
            label={form.fields.email.label}
            error={errors.email}
            className="col-span-2"
          >
            <input
              id="dp-email"
              type="email"
              className="field !min-h-11 !py-2"
              autoComplete="email"
              inputMode="email"
              placeholder={form.fields.email.placeholder}
              value={values.email}
              onChange={(e) => update({ email: e.target.value })}
              {...describe("email")}
            />
          </Field>
          <Field
            id="dp-message"
            label={form.fields.message.label}
            optional={form.fields.message.optional}
            error={errors.message}
            className="col-span-2"
          >
            <textarea
              id="dp-message"
              rows={2}
              className="field resize-none !py-2"
              placeholder={form.fields.message.placeholder}
              value={values.message}
              onChange={(e) => update({ message: e.target.value })}
              {...describe("message")}
            />
          </Field>

          {/* Honeypot: invisible to people, tempting to bots. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label htmlFor="dp-website">Ne pas remplir</label>
            <input
              ref={honeypot}
              id="dp-website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
            />
          </div>

          {/* Phones: the primary button stays pinned to the bottom of the screen. */}
          <div className="border-primary-100 sticky bottom-0 z-20 col-span-2 -mx-5 mt-1 border-t bg-white/95 px-5 py-3 backdrop-blur-sm lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0">
            <Button type="submit" size="lg" disabled={pending} className="w-full">
              {pending ? form.submitting : form.submit}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

function Recap({ recap, onReset }: { recap: DayPassRecap; onReset: () => void }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, []);
  const labels = form.success.labels;
  const guests =
    `${recap.adults} adulte${recap.adults > 1 ? "s" : ""}` +
    (recap.children > 0 ? `, ${recap.children} enfant${recap.children > 1 ? "s" : ""}` : "");
  const rows: [string, string][] = [
    [labels.name, recap.fullName],
    [labels.email, recap.email],
    [labels.phone, recap.phone],
    [labels.date, formatDay(recap.visitDate)],
    [labels.guests, guests],
    ...(recap.estimatedTotalDzd > 0
      ? ([[labels.total, formatDA(recap.estimatedTotalDzd)]] as [string, string][])
      : []),
  ];
  return (
    <div role="status" className="shadow-float mx-auto max-w-2xl bg-white p-6 sm:p-9">
      <span className="bg-primary-100 text-primary-700 grid size-14 place-items-center">
        <CheckIcon className="size-7" />
      </span>
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="font-display text-accent-800 mt-5 text-3xl font-medium outline-none"
      >
        {form.success.title}
      </h1>
      <p className="text-ink-muted mt-3 max-w-prose">{form.success.body}</p>
      <h2 className="text-accent-800 mt-8 text-sm font-semibold">
        <span className="text-ink-muted font-normal">
          {form.success.reference} {recap.reference}
        </span>
      </h2>
      {recap.ticketPath ? (
        <div className="bg-primary-50 mt-6 p-4">
          <p className="text-accent-800 font-semibold">{form.success.link.title}</p>
          <p className="text-ink-muted mt-1 text-[0.9375rem]">{form.success.link.body}</p>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            <Button href={recap.ticketPath} className="w-full">
              {form.success.link.open}
            </Button>
            <CopyButton
              text={recap.ticketPath}
              label={form.success.link.copy}
              copiedLabel={form.success.link.copied}
              className="border-accent-800 text-accent-800 hover:bg-accent-800 min-h-11 cursor-pointer border-[1.5px] px-5 py-3 text-[0.9375rem] font-semibold hover:text-white"
            />
          </div>
        </div>
      ) : null}
      <dl className="divide-sand-200 border-sand-200 mt-3 divide-y border">
        {rows.map(([term, detail]) => (
          <div key={term} className="grid gap-1 px-4 py-3 sm:grid-cols-[9rem_1fr] sm:gap-4">
            <dt className="text-ink-muted text-sm">{term}</dt>
            <dd className="font-medium break-words">{detail}</dd>
          </div>
        ))}
      </dl>
      <Button variant="secondary" className="mt-8" onClick={onReset}>
        {form.success.newRequest}
      </Button>
    </div>
  );
}
