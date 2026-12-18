/** Park capacity as a water level: the more visitors confirmed, the higher the water rises. */
export function ParkGauge({
  visitors,
  capacity,
  caption,
}: {
  visitors: number;
  capacity: number;
  caption?: string;
}) {
  const ratio = capacity > 0 ? Math.min(1, visitors / capacity) : 0;
  const pct = Math.round(ratio * 100);
  const over = visitors > capacity;
  return (
    <div
      className="a-gauge h-52"
      role="meter"
      aria-label="Fréquentation du parc aujourd’hui"
      aria-valuemin={0}
      aria-valuemax={capacity}
      aria-valuenow={visitors}
      aria-valuetext={`${visitors} visiteurs sur ${capacity} (${pct} %)`}
    >
      <div className="a-gauge-water" style={{ height: `${Math.max(ratio * 100, 4)}%` }} />
      <div className="relative flex h-full flex-col justify-between p-4">
        <div>
          <p className="font-display text-accent-900 text-5xl leading-none font-medium">
            {visitors}
            <span className="text-accent-700/70 text-2xl"> / {capacity}</span>
          </p>
          <p className="text-accent-800 mt-1 text-sm font-semibold">
            {over ? "Capacité dépassée" : `${pct} % de la capacité`}
          </p>
        </div>
        {caption ? (
          <p className="text-accent-800 w-fit rounded-[3px] bg-white/90 px-2 py-0.5 text-[0.8125rem] font-medium">
            {caption}
          </p>
        ) : null}
      </div>
    </div>
  );
}
