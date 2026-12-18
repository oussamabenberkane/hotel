"use client";

import { motion } from "motion/react";
import { hero } from "@/content/site";
import { Button } from "@/components/ui/Button";
import { Stepper } from "@/components/ui/Stepper";
import { addDays } from "@/lib/dates";
import { useToday } from "@/lib/use-today";
import { useState } from "react";

/** Quick request form. A glass panel that rises into place once the headline has landed. */
export function BookingBar() {
  const [values, setValues] = useState({ checkIn: "", checkOut: "", adults: 2, children: 0 });
  const update = (patch: Partial<typeof values>) => setValues((v) => ({ ...v, ...patch }));
  const today = useToday();

  const minCheckOut = values.checkIn ? addDays(values.checkIn, 1) : today;
  const labelClass = "text-foam mb-1.5 block text-sm font-semibold";

  return (
    <motion.form
      data-m
      aria-label="Demande de réservation rapide"
      action="/reservation"
      method="get"
      initial={{ opacity: 0, y: 48 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 1, delay: 1.1, ease: [0.22, 1, 0.36, 1] }}
      className="bg-accent-900/70 grid gap-4 border border-white/15 p-4 shadow-[0_30px_80px_-30px_rgb(0_0_0/0.6)] backdrop-blur-xl sm:grid-cols-2 sm:p-6 lg:grid-cols-[1fr_1fr_1fr_1fr_auto] lg:items-end"
    >
      <div>
        <label htmlFor="bar-checkIn" className={labelClass}>
          {hero.bar.checkIn}
        </label>
        <input
          id="bar-checkIn"
          name="checkIn"
          type="date"
          className="field-dark"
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
        <label htmlFor="bar-checkOut" className={labelClass}>
          {hero.bar.checkOut}
        </label>
        <input
          id="bar-checkOut"
          name="checkOut"
          type="date"
          className="field-dark"
          min={minCheckOut || undefined}
          value={values.checkOut}
          onChange={(event) => update({ checkOut: event.target.value })}
        />
      </div>
      <Stepper
        id="bar-adults"
        name="adults"
        tone="dark"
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
        tone="dark"
        label={hero.bar.children}
        noun="enfant"
        min={0}
        max={10}
        value={values.children}
        onChange={(children) => update({ children })}
      />
      <Button type="submit" variant="sun" size="lg" className="sm:col-span-2 lg:col-span-1">
        {hero.bar.submit}
      </Button>
      <p className="text-mist text-sm sm:col-span-2 lg:col-span-5">{hero.bar.hint}</p>
    </motion.form>
  );
}
