import { existsSync, openSync, readSync, closeSync } from "node:fs";
import path from "node:path";
import Image from "next/image";
import { site } from "@/content/site";

/**
 * THE one file to touch when swapping the logo.
 * Drop `logo.svg` (or .png/.webp) into /public/brand and it is picked up
 * automatically. For dark backgrounds add `logo-light.*` next to it; without
 * one, the dark logo is shown as a white silhouette. Without any file, a text
 * wordmark renders in the same place. This runs on the server at build time,
 * so the page stays static.
 */
const LOGO_EXTENSIONS = ["svg", "png", "webp"] as const;

function find(name: string): string | null {
  for (const ext of LOGO_EXTENSIONS) {
    if (existsSync(path.join(process.cwd(), "public", "brand", `${name}.${ext}`))) {
      return `/brand/${name}.${ext}`;
    }
  }
  return null;
}

/** Width and height of a PNG, read from its header, so the image keeps its true ratio. */
function pngSize(src: string): { width: number; height: number } | null {
  if (!src.endsWith(".png")) return null;
  try {
    const fd = openSync(path.join(process.cwd(), "public", src), "r");
    const header = Buffer.alloc(24);
    readSync(fd, header, 0, 24, 0);
    closeSync(fd);
    return { width: header.readUInt32BE(16), height: header.readUInt32BE(20) };
  } catch {
    return null;
  }
}

export function Logo({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const lightSrc = tone === "light" ? find("logo-light") : null;
  const src = lightSrc ?? find("logo");

  if (src) {
    const size = pngSize(src) ?? { width: 120, height: 40 };
    // Trimmed logos (very wide) read at a smaller height than padded ones.
    const trimmed = size.width / size.height > 5;
    const silhouette = tone === "light" && !lightSrc;
    return (
      <Image
        src={src}
        alt={site.name}
        width={size.width}
        height={size.height}
        unoptimized={src.endsWith(".svg")}
        className={`w-auto ${trimmed ? "h-6 sm:h-7" : "h-9"} ${silhouette ? "brightness-0 invert" : ""}`}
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
