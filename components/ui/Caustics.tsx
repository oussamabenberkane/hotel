/**
 * Two slow, opposed layers of caustic light. Decorative; sits behind content.
 * `soft` dims it for dark sections so text on top keeps AA contrast.
 */
export function Caustics({ className = "", soft = false }: { className?: string; soft?: boolean }) {
  return (
    <div aria-hidden="true" data-soft={soft || undefined} className={`caustics ${className}`}>
      <span />
      <span />
    </div>
  );
}
