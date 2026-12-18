"use client";

import { MinusIcon, PlusIcon } from "./icons";

type StepperProps = {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  /** Singular noun for button labels, e.g. "adulte". */
  noun: string;
  error?: string;
  /** Form field name, so the stepper can submit with a plain GET/POST form. */
  name?: string;
  /** "dark" for the night palette (the landing booking bar). */
  tone?: "light" | "dark";
};

export function Stepper({
  id,
  label,
  value,
  min,
  max,
  onChange,
  noun,
  error,
  name,
  tone = "light",
}: StepperProps) {
  const dark = tone === "dark";
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const errorId = error ? `${id}-error` : undefined;

  return (
    <div>
      <label
        htmlFor={id}
        className={`mb-1.5 block text-sm font-semibold ${dark ? "text-foam" : "text-accent-800"}`}
      >
        {label}
      </label>
      <div
        className={`flex min-h-12 items-center justify-between px-1.5 ${
          dark
            ? `hover:border-coral-400 border bg-[rgb(4_18_31/0.55)] transition-colors duration-200 ${error ? "border-[#f0877a]" : "border-white/25"}`
            : `border-[1.5px] bg-white ${error ? "border-[#b42318]" : "border-sand-300"}`
        }`}
      >
        <button
          type="button"
          onClick={() => onChange(clamp(value - 1))}
          disabled={value <= min}
          aria-label={`Retirer un ${noun}`}
          className={`grid size-11 cursor-pointer place-items-center transition-colors duration-200 active:scale-90 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent ${dark ? "text-coral-300 hover:bg-white/10" : "text-primary-700 hover:bg-primary-100"}`}
        >
          <MinusIcon className="size-5" />
        </button>
        <input
          id={id}
          name={name}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={Number.isNaN(value) ? "" : value}
          onChange={(event) =>
            onChange(event.target.value === "" ? NaN : Number(event.target.value))
          }
          onBlur={() => onChange(Number.isNaN(value) ? min : clamp(value))}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          className={`${dark ? "text-foam" : "text-ink"} w-12 [appearance:textfield] bg-transparent text-center text-lg font-semibold focus-visible:outline-offset-4 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}
        />
        <button
          type="button"
          onClick={() => onChange(clamp(value + 1))}
          disabled={value >= max}
          aria-label={`Ajouter un ${noun}`}
          className={`grid size-11 cursor-pointer place-items-center transition-colors duration-200 active:scale-90 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent ${dark ? "text-coral-300 hover:bg-white/10" : "text-primary-700 hover:bg-primary-100"}`}
        >
          <PlusIcon className="size-5" />
        </button>
      </div>
      {error ? (
        <p id={errorId} className="mt-1.5 text-sm font-medium text-[#b42318]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
