import { existsSync } from "node:fs";
import path from "node:path";
import Image from "next/image";
import { site } from "@/content/site";

/**
 * THE one file to touch when swapping the logo.
 * Drop `logo.svg` (or .png/.webp) into /public/brand and it is picked up
 * automatically. Without a file, a text wordmark renders in the same place.
 * This runs on the server at build time, so the page stays static.
 */
const LOGO_EXTENSIONS = ["svg", "png", "webp"] as const;

function findLogo(): string | null {
  for (const ext of LOGO_EXTENSIONS) {
    if (existsSync(path.join(process.cwd(), "public", "brand", `logo.${ext}`))) {
      return `/brand/logo.${ext}`;
    }
  }
  return null;
}

export function Logo({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const src = findLogo();

  if (src) {
    return (
      <Image
        src={src}
        alt={site.name}
        width={120}
        height={40}
        priority
        unoptimized={src.endsWith(".svg")}
        className="h-9 w-auto"
      />
    );
  }

  return (
    <span
      className={`font-display inline-flex items-center gap-2 text-2xl font-semibold tracking-tight ${
        tone === "light" ? "text-white" : "text-accent-800"
      }`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 32 32"
        className={`size-7 ${tone === "light" ? "text-primary-200" : "text-primary-600"}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      >
        <path d="M3 12c3.500 0 3.500 3 7 3s3.500-3 7-3 3.500 3 7 3 2.500-1.500 5-1.500" />
        <path d="M3 20c3.500 0 3.500 3 7 3s3.500-3 7-3 3.500 3 7 3 2.500-1.500 5-1.500" />
      </svg>
      {site.name}
    </span>
  );
}
