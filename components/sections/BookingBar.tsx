"use client";

import { hero } from "@/content/site";
import { Button } from "@/components/ui/Button";
import { Stepper } from "@/components/ui/Stepper";
import { addDays } from "@/lib/dates";
import { useToday } from "@/lib/use-today";
import { useState } from "react";

export function BookingBar() {
  const [values, setValues] = useState({ checkIn: "", checkOut: "", adults: 2, children: 0 });
  const update = (patch: Partial<typeof values>) => setValues((v) => ({ ...v, ...patch }));
  const today = useToday();

  const minCheckOut = values.checkIn ? addDays(values.checkIn, 1) : today;

  return (
    <form
      aria-label="Demande de réservation rapide"
      action="/reservation"
      method="get"
      className="shadow-float grid gap-4 bg-white p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-[1fr_1fr_1fr_1fr_auto] lg:items-end"
    >
      <div>
        <label htmlFor="bar-checkIn" className="text-accent-800 mb-1.5 block text-sm font-semibold">
          {hero.bar.checkIn}
        </label>
        <input
          id="bar-checkIn"
          name="checkIn"
          type="date"
          className="field"
          min={today || undefined}
          value={values.checkIn}
          onChange={(event) => {
            const checkIn = event.target.value;
            update({
              checkIn,
              ...(values.checkOut && checkIn && values.checkOut <= checkIn ? { checkOut: "" } : {}),
            });
          }}
        />
      </div>
      <div>
        <label
          htmlFor="bar-checkOut"
          className="text-accent-800 mb-1.5 block text-sm font-semibold"
        >
          {hero.bar.checkOut}
        </label>
        <input
          id="bar-checkOut"
          name="checkOut"
          type="date"
          className="field"
          min={minCheckOut || undefined}
          value={values.checkOut}
          onChange={(event) => update({ checkOut: event.target.value })}
        />
      </div>
      <Stepper
        id="bar-adults"
        name="adults"
        label={hero.bar.adults}
        noun="adulte"
        min={1}
        max={10}
        value={values.adults}
        onChange={(adults) => update({ adults })}
      />
      <Stepper
        id="bar-children"
        name="children"
        label={hero.bar.children}
        noun="enfant"
        min={0}
        max={10}
        value={values.children}
        onChange={(children) => update({ children })}
      />
      <Button type="submit" size="lg" className="sm:col-span-2 lg:col-span-1">
        {hero.bar.submit}
      </Button>
      <p className="text-ink-muted text-sm sm:col-span-2 lg:col-span-5">{hero.bar.hint}</p>
    </form>
  );
}
