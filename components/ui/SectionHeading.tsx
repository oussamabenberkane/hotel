import type { ReactNode } from "react";

export function SectionHeading({
  id,
  title,
  intro,
  tone = "light",
  className = "",
}: {
  id: string;
  title: string;
  intro?: ReactNode;
  tone?: "light" | "dark";
  className?: string;
}) {
  return (
    <div className={`max-w-2xl ${className}`}>
      <h2
        id={id}
        className={`font-display text-[1.875rem] leading-[1.1] font-medium tracking-tight text-balance sm:text-4xl lg:text-[clamp(2rem,5.2svh,2.875rem)] ${
          tone === "dark" ? "text-white" : "text-accent-800"
        }`}
      >
        {title}
      </h2>
      {intro ? (
        <p
          className={`mt-3 text-base text-pretty sm:text-lg ${tone === "dark" ? "text-primary-100" : "text-ink-muted"}`}
        >
          {intro}
        </p>
      ) : null}
    </div>
  );
}
