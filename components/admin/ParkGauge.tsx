/**
 * Park capacity as a water level on a dark tile: the more visitors confirmed, the higher the
 * water rises. A chip states the load in words (never colour alone).
 */
export function ParkGauge({
  visitors,
  capacity,
  caption,
  closed = false,
}: {
  visitors: number;
  capacity: number;
  caption?: string;
  /** Out of season: the park is shut, so no load label. */
  closed?: boolean;
}) {
  const ratio = capacity > 0 ? Math.min(1, visitors / capacity) : 0;
  const pct = Math.round(ratio * 100);
  const over = visitors > capacity;
  const free = Math.max(0, capacity - visitors);
  const load = closed
    ? "Fermé"
    : over || pct >= 100
      ? "Complet"
      : pct >= 85
        ? "Presque complet"
        : pct >= 60
          ? "Animé"
          : "Fluide";
  return (
    <div
      className="a-gauge h-[16.5rem]"
      role="meter"
      aria-label="Fréquentation du parc aujourd’hui"
      aria-valuemin={0}
      aria-valuemax={capacity}
      aria-valuenow={visitors}
      aria-valuetext={`${visitors} visiteurs sur ${capacity} (${pct} %)`}
    >
      <div className="a-gauge-water" style={{ height: `${Math.max(ratio * 100, 4)}%` }} />
      <div className="relative flex h-full flex-col justify-between p-5 text-white">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm font-semibold text-[#cfe9f2]">Visiteurs au parc</p>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold ring-1 ring-white/20 backdrop-blur-sm">
            <span className="size-1.5 rounded-full bg-[#7fe3b3]" aria-hidden="true" />
            {load}
          </span>
        </div>
        <div>
          <p className="font-display text-[3.5rem] leading-none font-bold tracking-[-0.03em]">
            {visitors}
            <span className="text-[1.625rem] font-semibold text-white/70"> / {capacity}</span>
          </p>
          <p className="mt-2 text-[0.8125rem] font-semibold text-white/90">
            {over
              ? "Capacité dépassée"
              : `${pct} % de la capacité · ${free} place${free > 1 ? "s" : ""} disponible${free > 1 ? "s" : ""}`}
          </p>
          {caption ? <p className="mt-0.5 text-[0.8125rem] text-white/75">{caption}</p> : null}
        </div>
      </div>
    </div>
  );
}
