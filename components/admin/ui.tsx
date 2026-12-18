import Link from "next/link";
import type { ReactNode } from "react";
import type { Tone } from "@/lib/admin/labels";
import { AlertIcon } from "./icons";

export function StatusBadge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className="a-badge" data-tone={tone}>
      {children}
    </span>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div>
        <h1 className="font-display text-accent-800 text-[1.875rem] leading-tight font-bold tracking-[-0.02em]">
          {title}
        </h1>
        {description ? <p className="text-ink-muted mt-1.5 max-w-2xl">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function Panel({
  title,
  description,
  actions,
  children,
  className = "",
  flush = false,
}: {
  title?: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  /** No inner padding: for tables. */
  flush?: boolean;
}) {
  return (
    <section className={`a-panel ${className}`}>
      {title ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--a-line-soft)] px-5 py-4">
          <div>
            <h2 className="font-display text-accent-800 text-[1.0625rem] font-semibold tracking-[-0.01em]">
              {title}
            </h2>
            {description ? <p className="text-ink-muted text-sm">{description}</p> : null}
          </div>
          {actions}
        </div>
      ) : null}
      <div className={flush ? "" : "p-5"}>{children}</div>
    </section>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: { href: string; label: string };
}) {
  return (
    <div className="px-6 py-12 text-center">
      <p className="font-display text-accent-800 font-semibold">{title}</p>
      {children ? <p className="text-ink-muted mx-auto mt-1 max-w-md text-sm">{children}</p> : null}
      {action ? (
        <Link href={action.href} className="a-btn a-btn-secondary mt-4">
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}

export function InlineError({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <div
      id={id}
      role="alert"
      className="flex gap-2.5 rounded-xl border border-[#f0c0ca] bg-[#fff5f7] px-3.5 py-2.5 text-sm font-medium text-[#8a1d3a]"
    >
      <AlertIcon className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

export function Notice({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: "info" | "warn";
}) {
  return (
    <div
      className={`rounded-xl border px-3.5 py-2.5 text-sm ${
        tone === "warn"
          ? "border-[#f0d58f] bg-[#fff9e8] text-[#6b4300]"
          : "border-primary-200 bg-primary-50 text-primary-800"
      }`}
    >
      {children}
    </div>
  );
}

/** Label + control + hint/error for the dense staff forms. */
export function AField({
  id,
  label,
  hint,
  error,
  children,
  className = "",
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="text-accent-800 mb-1 block text-sm font-semibold">
        {label}
      </label>
      {children}
      {hint && !error ? <p className="text-ink-muted mt-1 text-[0.8125rem]">{hint}</p> : null}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-[0.8125rem] font-medium text-[#b42318]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Previous/next links that keep every other query parameter. */
export function Pagination({
  page,
  pageSize,
  total,
  hrefFor,
}: {
  page: number;
  pageSize: number;
  total: number;
  hrefFor: (page: number) => string;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--a-line-soft)] px-4 py-3 text-sm"
    >
      <p className="text-ink-muted">
        {from}–{to} sur {total}
      </p>
      <div className="flex items-center gap-2">
        {page > 1 ? (
          <Link href={hrefFor(page - 1)} className="a-btn a-btn-secondary a-btn-sm">
            Précédent
          </Link>
        ) : null}
        <span className="text-ink-muted px-1">
          Page {page} sur {pages}
        </span>
        {page < pages ? (
          <Link href={hrefFor(page + 1)} className="a-btn a-btn-secondary a-btn-sm">
            Suivant
          </Link>
        ) : null}
      </div>
    </nav>
  );
}
