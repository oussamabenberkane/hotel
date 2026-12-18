import { Contact } from "@/components/sections/Contact";
import { Faq } from "@/components/sections/Faq";
import { Gallery } from "@/components/sections/Gallery";
import { Hero } from "@/components/sections/Hero";
import { Park } from "@/components/sections/Park";
import { Reviews } from "@/components/sections/Reviews";
import { Rooms } from "@/components/sections/Rooms";
import { Services } from "@/components/sections/Services";
import { getCatalog } from "@/lib/data/catalog";
import { hotelJsonLd } from "@/lib/seo";

/** Static page, refreshed every 5 minutes and on demand (catalog tag) so DB-backed rooms and prices stay current. */
export const revalidate = 300;

export default async function HomePage() {
  const catalog = await getCatalog();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(hotelJsonLd(catalog.rooms.length)).replace(/</g, "\\u003c"),
        }}
      />
      <Hero />
      <Rooms rooms={catalog.rooms} />
      <Park prices={catalog.dayPassPrices} />
      <Services />
      <Gallery />
      <Reviews />
      <Faq />
      <Contact />
    </>
  );
}
