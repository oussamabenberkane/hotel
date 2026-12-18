import type { ReactNode } from "react";

/** Label + control + error line, shared by the booking forms. */
export function Field({
  id,
  label,
  optional,
  error,
  children,
  className = "",
}: {
  id: string;
  label: string;
  optional?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="text-accent-800 mb-1 block text-sm font-semibold">
        {label}
        {optional ? <span className="text-ink-muted ml-1.5 font-normal">{optional}</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-sm font-medium text-[#b42318]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
