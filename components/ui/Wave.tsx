/**
 * Animated waterline. Fill it with the colour of the section it BELONGS to
 * (via `className`, e.g. "text-[#0a3350]"): the filled area is the section, and
 * the area above the curve stays transparent so the page behind shows through.
 * `flip` mirrors it so the curve sits on a section's bottom edge instead.
 *
 * Two layers drift in opposite directions at different speeds. The path has a
 * period of 720 units and the svg is four periods wide, so a -50% shift loops
 * without a seam. Only `transform` animates.
 */
const PATH = "M0 40Q180 0 360 40T720 40T1080 40T1440 40T1800 40T2160 40T2520 40T2880 40V80H0z";

export function Wave({ className = "", flip = false }: { className?: string; flip?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none relative block h-8 w-full overflow-hidden sm:h-10 lg:h-14 ${flip ? "-scale-y-100" : ""} ${className}`}
    >
      <svg
        focusable="false"
        viewBox="0 0 2880 80"
        preserveAspectRatio="none"
        className="wave-layer animate-wave-b absolute inset-0 h-full w-[200%] opacity-45"
        fill="currentColor"
      >
        <path d={PATH} transform="translate(0 -9)" />
      </svg>
      <svg
        focusable="false"
        viewBox="0 0 2880 80"
        preserveAspectRatio="none"
        className="wave-layer animate-wave-a absolute inset-0 h-full w-[200%]"
        fill="currentColor"
      >
        <path d={PATH} />
      </svg>
    </div>
  );
}
