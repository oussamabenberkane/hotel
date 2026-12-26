/**
 * Prepares the Poly Haven ground textures and sky (CC0) for the AI centre: smaller files, paler
 * terraces and greener grass.
 *
 *   node scripts/build-ai-ground.mjs <folder with the downloaded 1K files>
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const SRC = process.argv[2];
if (!SRC) throw new Error("Usage: node scripts/build-ai-ground.mjs <folder>");
const OUT = path.resolve("public/models/ai");
const TONES = {
  patio_tiles: { saturation: 0.32, brightness: 1.42 },
  leafy_grass: { saturation: 1.1, brightness: 0.95, hue: 28 },
  large_floor_tiles_02: { saturation: 0.8, brightness: 1.35 },
  coast_sand_01: { saturation: 0.9, brightness: 1.25 },
};
await Promise.all(
  fs
    .readdirSync(SRC)
    .filter((f) => f.endsWith(".jpg"))
    .map((f) => {
      const normal = f.includes("_nor_gl");
      const name = f.replace("_nor_gl.jpg", "").replace("_diff.jpg", "");
      const image = sharp(path.join(SRC, f)).resize(1024, 1024);
      if (!normal && TONES[name]) image.modulate(TONES[name]);
      return image
        .webp({ quality: normal ? 82 : 76, effort: 6 })
        .toFile(path.join(OUT, `${name}${normal ? "_normal" : ""}.webp`));
    }),
);
fs.copyFileSync(path.join(SRC, "sky.hdr"), path.join(OUT, "sky.hdr"));
