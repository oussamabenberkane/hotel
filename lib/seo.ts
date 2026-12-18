import { park } from "@/content/park";
import { site } from "@/content/site";

/** schema.org Hotel markup for the landing page. */
export function hotelJsonLd(roomTypeCount: number, times: { checkIn: string; checkOut: string }) {
  const { contact } = site;
  const sameAs = site.social.map((s) => s.href).filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@type": "Hotel",
    name: site.name,
    description: site.description,
    url: site.url,
    image: `${site.url}/opengraph-image`,
    telephone: contact.phone,
    email: contact.email,
    inLanguage: "fr-FR",
    checkinTime: times.checkIn,
    checkoutTime: times.checkOut,
    petsAllowed: false,
    address: {
      "@type": "PostalAddress",
      streetAddress: contact.streetAddress,
      postalCode: contact.postalCode,
      addressLocality: contact.locality,
      addressRegion: contact.region,
      addressCountry: contact.countryCode,
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: contact.latitude,
      longitude: contact.longitude,
    },
    amenityFeature: [
      { "@type": "LocationFeatureSpecification", name: "Parc aquatique", value: true },
      { "@type": "LocationFeatureSpecification", name: "Restaurant", value: true },
      { "@type": "LocationFeatureSpecification", name: "Spa", value: true },
      ...park.activities.map((name) => ({
        "@type": "LocationFeatureSpecification",
        name,
        value: true,
      })),
    ],
    numberOfRooms: roomTypeCount,
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}
