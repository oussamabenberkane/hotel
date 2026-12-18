import { park } from "@/content/park";
import { rooms } from "@/content/rooms";
import { site } from "@/content/site";

/** schema.org Hotel markup for the landing page. */
export function hotelJsonLd() {
  const { contact } = site;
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
    checkinTime: "14:00",
    checkoutTime: "12:00",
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
    numberOfRooms: rooms.length,
    // TODO: add `sameAs` with real social profile URLs once they exist.
  };
}
