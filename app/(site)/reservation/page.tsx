import type { Metadata } from "next";
import { reservationPage } from "@/content/booking";
import { ReservationExperience } from "@/components/reservation/ReservationExperience";
import { getCatalog } from "@/lib/data/catalog";
import { getBlockedRanges, horizonEnd } from "@/lib/data/blocked-dates";
import { parsePrefill } from "@/lib/reservation-params";
import { todayInAlgiers } from "@/lib/validation/booking";

export const metadata: Metadata = {
  title: reservationPage.meta.title,
  description: reservationPage.meta.description,
  alternates: { canonical: "/reservation" },
  robots: { index: true, follow: true },
  openGraph: {
    title: reservationPage.meta.title,
    description: reservationPage.meta.description,
    url: "/reservation",
  },
};

export default async function ReservationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const today = todayInAlgiers();
  const maxDate = horizonEnd(today);
  const [params, { ranges, degraded }, catalog] = await Promise.all([
    searchParams,
    getBlockedRanges(today),
    getCatalog(),
  ]);

  return (
    <ReservationExperience
      rooms={catalog.rooms}
      blocked={ranges}
      degraded={degraded}
      today={today}
      maxDate={maxDate}
      prefill={parsePrefill(
        params,
        today,
        maxDate,
        ranges,
        catalog.rooms.map((room) => room.slug),
      )}
    />
  );
}
