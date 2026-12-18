/**
 * Wavy section edge. Fill it with the colour of the section BELOW via
 * `className` (e.g. "text-sand-50"); `flip` mirrors it vertically for the top edge.
 */
export function Wave({ className = "", flip = false }: { className?: string; flip?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 1440 80"
      preserveAspectRatio="none"
      className={`block h-8 w-full sm:h-10 lg:h-12 ${flip ? "-scale-y-100" : ""} ${className}`}
      fill="currentColor"
    >
      <path d="M0 48c120 0 180-32 330-32s210 40 380 40 250-44 400-44 220 28 330 28v44H0z" />
    </svg>
  );
}
