import type { MetadataRoute } from "next";
import { site } from "@/content/site";

/** Light PWA: installable, opens on "Mon séjour". No push notifications. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${site.name}, mon séjour`,
    short_name: site.name,
    description: "Suivez votre réservation et retrouvez vos billets du parc.",
    lang: "fr",
    dir: "ltr",
    start_url: "/sejour",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#04121f",
    theme_color: "#04121f",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
