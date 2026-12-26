import { Closing } from "@/components/sections/Closing";
import { Contact } from "@/components/sections/Contact";
import { Faq } from "@/components/sections/Faq";
import { Gallery } from "@/components/sections/Gallery";
import { Hero } from "@/components/sections/Hero";
import { HowItWorks } from "@/components/sections/HowItWorks";
import { Park } from "@/components/sections/Park";
import { Reviews } from "@/components/sections/Reviews";
import { Rooms } from "@/components/sections/Rooms";
import { Services } from "@/components/sections/Services";
import { Stays } from "@/components/sections/Stays";
import { LandingShell } from "@/components/motion/LandingShell";
import { getCatalog } from "@/lib/data/catalog";
import { hotelJsonLd } from "@/lib/seo";
import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: { canonical: "/hotel" },
  openGraph: { url: "/hotel" },
};

/** Static page, refreshed every 5 minutes and on demand (catalog tag) so DB-backed rooms and prices stay current. */
export const revalidate = 300;

export default async function HomePage() {
  const catalog = await getCatalog();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(hotelJsonLd(catalog.rooms.length, catalog.hours)).replace(
            /</g,
            "\\u003c",
          ),
        }}
      />
      <LandingShell>
        <Hero />
        <Stays rooms={catalog.rooms} dayPassPrices={catalog.dayPassPrices} />
        <Rooms rooms={catalog.rooms} />
        <Park prices={catalog.dayPassPrices} hours={catalog.hours} />
        <HowItWorks />
        <Services />
        <Gallery />
        <Reviews />
        <Faq hours={catalog.hours} />
        <Closing />
        <Contact hours={catalog.hours} />
      </LandingShell>
    </>
  );
}
