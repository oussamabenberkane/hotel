/** Shown while a staff page loads: the page frame stays, only the content shimmers. */
export default function Loading() {
  return (
    <div role="status" aria-label="Chargement" className="space-y-6">
      <div className="a-skel h-9 w-64" />
      <div className="grid gap-4 md:grid-cols-3">
        <div className="a-skel h-28" />
        <div className="a-skel h-28" />
        <div className="a-skel h-28" />
      </div>
      <div className="a-skel h-72" />
    </div>
  );
}
