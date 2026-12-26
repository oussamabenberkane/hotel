import type { MetadataRoute } from "next";
import { HOTEL_HOME, legal, site } from "@/content/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    "",
    HOTEL_HOME,
    "/reservation",
    "/billets",
    `/${legal.mentions.slug}`,
    `/${legal.privacy.slug}`,
  ];
  return routes.map((route) => ({
    url: `${site.url}${route}`,
    changeFrequency: route === "" || route === HOTEL_HOME ? "weekly" : "yearly",
    priority: route === "" ? 0.8 : route === HOTEL_HOME ? 1 : route === "/reservation" ? 0.9 : 0.4,
  }));
}
