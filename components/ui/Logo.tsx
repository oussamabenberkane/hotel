import { site } from "@/content/site";

/**
 * Dreamworld wordmark: a rounded night-blue tile holding two waves and a coral sun, then the
 * name. THE one file to touch when the brand artwork changes. `tone="light"` is for dark
 * backgrounds (the tile stays, the text turns white). `subtitle` adds a small line under the name
 * (the staff area uses "Gestion de l’hôtel").
 */
export function BrandTile({ className = "size-10" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40" className={className} fill="none" focusable="false">
      <rect width="40" height="40" rx="11" fill="#0a4a62" />
      <circle cx="27.5" cy="11.5" r="3.6" fill="#ff6b4a" />
      <path
        d="M7 21c3 0 3 2.6 6.5 2.6S16.500 21 20 21s3 2.600 6.500 2.600S29.500 21 33 21"
        stroke="#fff"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M7 28c3 0 3 2.600 6.500 2.600S16.500 28 20 28s3 2.600 6.500 2.600S29.500 28 33 28"
        stroke="#7fd3ea"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Logo({ tone = "dark", subtitle }: { tone?: "dark" | "light"; subtitle?: string }) {
  const light = tone === "light";
  return (
    <span className="inline-flex items-center gap-3">
      <BrandTile className="size-10 shrink-0" />
      <span className="flex flex-col leading-none">
        <span
          className={`font-display text-xl font-bold tracking-tight uppercase ${
            light ? "text-white" : "text-accent-800"
          }`}
        >
          {site.name}
        </span>
        {subtitle ? (
          <span
            className={`mt-1 text-xs font-medium ${
              light ? "text-[#8fb5c4]" : "text-ink-muted"
            }`}
          >
            {subtitle}
          </span>
        ) : null}
      </span>
    </span>
  );
}
