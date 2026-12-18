import Link from "next/link";
import { formatMonth } from "@/lib/dates";
import { currentMonth, shiftMonth } from "@/lib/queries/admin/finance";

/** Previous / next month, never past the current one. Keeps the page's own path. */
export function MonthNav({ month, basePath }: { month: string; basePath: string }) {
  const now = currentMonth();
  const next = shiftMonth(month, 1);
  const cls = "a-btn a-btn-secondary a-btn-sm";
  return (
    <nav aria-label="Mois" className="flex items-center gap-2">
      <Link
        href={`${basePath}?mois=${shiftMonth(month, -1)}`}
        className={cls}
        aria-label="Mois précédent"
      >
        ←
      </Link>
      <span className="font-display text-accent-800 min-w-36 text-center font-semibold capitalize">
        {formatMonth(`${month}-01`)}
      </span>
      {next <= now ? (
        <Link href={`${basePath}?mois=${next}`} className={cls} aria-label="Mois suivant">
          →
        </Link>
      ) : (
        <span className={`${cls} pointer-events-none opacity-40`} aria-hidden="true">
          →
        </span>
      )}
      {month !== now ? (
        <Link
          href={basePath}
          className="text-primary-700 ml-1 text-sm font-semibold hover:underline"
        >
          Ce mois-ci
        </Link>
      ) : null}
    </nav>
  );
}
