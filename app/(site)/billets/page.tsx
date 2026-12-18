import type { Metadata } from "next";
import { DayPassExperience } from "@/components/daypass/DayPassExperience";
import { Container } from "@/components/ui/Container";
import { getCatalog } from "@/lib/data/catalog";
import { dayPassHorizon } from "@/lib/validation/day-pass";
import { ticketsPage } from "@/content/park";
import { todayInAlgiers } from "@/lib/dates";

export const metadata: Metadata = {
  title: ticketsPage.meta.title,
  description: ticketsPage.meta.description,
  alternates: { canonical: "/billets" },
  openGraph: {
    title: ticketsPage.meta.title,
    description: ticketsPage.meta.description,
    url: "/billets",
  },
};

/** Static, refreshed every 5 minutes and when an owner changes prices or the season. */
export const revalidate = 300;

export default async function TicketsPage() {
  const catalog = await getCatalog();
  const today = todayInAlgiers();
  return (
    <Container className="py-12 sm:py-20">
      <DayPassExperience
        prices={catalog.dayPassPrices}
        season={catalog.parkSeason}
        today={today}
        maxDate={dayPassHorizon(today)}
      />
    </Container>
  );
}
