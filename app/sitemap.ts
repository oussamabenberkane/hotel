import type { MetadataRoute } from "next";
import { legal, site } from "@/content/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    "",
    "/reservation",
    "/billets",
    `/${legal.mentions.slug}`,
    `/${legal.privacy.slug}`,
  ];
  return routes.map((route) => ({
    url: `${site.url}${route}`,
    changeFrequency: route === "" ? "weekly" : "yearly",
    priority: route === "" ? 1 : route === "/reservation" ? 0.9 : 0.4,
  }));
}
