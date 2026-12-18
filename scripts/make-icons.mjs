// Builds the PWA icons from the brand tile of components/ui/Logo.tsx (BrandTile).
// Re-run after changing the brand artwork: node scripts/make-icons.mjs
import sharp from "sharp";

const art = `
  <circle cx="27.5" cy="11.5" r="3.6" fill="#ff6b4a"/>
  <path d="M7 21c3 0 3 2.6 6.5 2.6S16.5 21 20 21s3 2.6 6.5 2.6S29.5 21 33 21" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none"/>
  <path d="M7 28c3 0 3 2.6 6.5 2.6S16.5 28 20 28s3 2.6 6.5 2.6S29.5 28 33 28" stroke="#7fd3ea" stroke-width="2.4" stroke-linecap="round" fill="none"/>`;

/** `scale` < 1 keeps the artwork inside a safe zone (maskable icons); `radius` rounds the tile. */
function svg(size, { scale, radius }) {
  const t = (1 - scale) * 20;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 40 40">
    <rect width="40" height="40" rx="${radius}" fill="#0a4a62"/>
    <g transform="translate(${t} ${t}) scale(${scale})">${art}</g></svg>`);
}

async function write(size, opts, out) {
  await sharp(svg(size, opts), { density: 384 }).resize(size, size).png().toFile(out);
  console.log("wrote", out);
}

await write(192, { scale: 1, radius: 8 }, "public/icons/icon-192.png");
await write(512, { scale: 1, radius: 8 }, "public/icons/icon-512.png");
// Maskable: full-bleed background, artwork inside the central safe zone.
await write(512, { scale: 0.62, radius: 0 }, "public/icons/icon-maskable-512.png");
await write(180, { scale: 0.8, radius: 0 }, "app/apple-icon.png");
