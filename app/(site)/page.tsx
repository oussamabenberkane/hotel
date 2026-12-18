import { Contact } from "@/components/sections/Contact";
import { Faq } from "@/components/sections/Faq";
import { Gallery } from "@/components/sections/Gallery";
import { Hero } from "@/components/sections/Hero";
import { Park } from "@/components/sections/Park";
import { Reviews } from "@/components/sections/Reviews";
import { Rooms } from "@/components/sections/Rooms";
import { Services } from "@/components/sections/Services";
import { hotelJsonLd } from "@/lib/seo";

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(hotelJsonLd()).replace(/</g, "\\u003c") }}
      />
      <Hero />
      <Rooms />
      <Park />
      <Services />
      <Gallery />
      <Reviews />
      <Faq />
      <Contact />
    </>
  );
}
