import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    // No 3840 step: nothing on this site is displayed wider than ~1920 CSS px.
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
  },
  async headers() {
    // Guest access links carry a secret in the URL: never leak it through the Referer header,
    // never index it, never let a shared cache keep it.
    const privateHeaders = [
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
      { key: "Cache-Control", value: "private, no-store, max-age=0" },
    ];
    return [
      { source: "/sejour/:path*", headers: privateHeaders },
      { source: "/billet/:path*", headers: privateHeaders },
      // The service worker must always be revalidated so updates reach phones.
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, max-age=0" },
          { key: "Content-Type", value: "text/javascript; charset=utf-8" },
        ],
      },
    ];
  },
};

export default nextConfig;
