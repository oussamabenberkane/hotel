import type { Metadata } from "next";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { park, ticketsPage } from "@/content/park";
import { formatDA } from "@/lib/format";

export const metadata: Metadata = {
  title: ticketsPage.title,
  description: "Billets journée pour le parc aquatique d’Aquahotel à Melbou.",
  alternates: { canonical: "/billets" },
};

export default function TicketsPage() {
  // TODO: day-pass purchase flow (cart, payment, QR tickets) is out of scope for v1.
  return (
    <Container className="py-16 sm:py-24">
      <h1 className="font-display text-accent-800 max-w-2xl text-4xl font-medium text-balance sm:text-5xl">
        {ticketsPage.title}
      </h1>
      <p className="text-ink-muted mt-5 max-w-prose text-lg">{ticketsPage.body}</p>
      <ul className="divide-sand-300 border-sand-300 mt-10 max-w-md divide-y divide-dashed border-y border-dashed">
        {park.passes.map((pass) => (
          <li key={pass.id} className="flex items-baseline justify-between gap-4 py-4">
            <span>
              <span className="block font-semibold">{pass.label}</span>
              <span className="text-ink-muted text-sm">{pass.detail}</span>
            </span>
            <span className="font-display text-accent-800 text-2xl font-medium">
              {formatDA(pass.price)}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-ink-muted mt-3 text-sm">{park.public.priceNote}</p>
      <div className="mt-10">
        <Button href="/" variant="secondary">
          {ticketsPage.back}
        </Button>
      </div>
    </Container>
  );
}
