/**
 * Turns the downloaded Microsoft Rocketbox avatars (MIT licence) into the light files the AI
 * centre loads: public/models/ai/<name>.bin (mesh, three levels of detail, 22 joints) and .webp
 * textures. Clothes are stored in grey with a mask, so the app picks the colours.
 *
 *   node scripts/build-ai-people.mjs <folder with one sub-folder per avatar>
 */
import fs from "node:fs";
import path from "node:path";
import { MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { TGALoader } from "three/examples/jsm/loaders/TGALoader.js";

globalThis.window ??= globalThis;
globalThis.document ??= {
  createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }),
};

const SRC = process.argv[2];
if (!SRC) throw new Error("Usage: node scripts/build-ai-people.mjs <folder>");
const OUT = path.resolve("public/models/ai");
fs.mkdirSync(OUT, { recursive: true });

const JOINTS = [
  "Pelvis",
  "Spine",
  "Spine1",
  "Spine2",
  "Neck",
  "Head",
  "L_Clavicle",
  "L_UpperArm",
  "L_Forearm",
  "L_Hand",
  "R_Clavicle",
  "R_UpperArm",
  "R_Forearm",
  "R_Hand",
  "L_Thigh",
  "L_Calf",
  "L_Foot",
  "L_Toe0",
  "R_Thigh",
  "R_Calf",
  "R_Foot",
  "R_Toe0",
];
const J = Object.fromEntries(JOINTS.map((n, i) => [n, i]));
const isArm = (j) => (j >= 7 && j <= 9) || (j >= 11 && j <= 13);
const isLeg = (j) => j >= 14;
const isFoot = (j) => [16, 17, 20, 21].includes(j);
const isHand = (j) => j === J.L_Hand || j === J.R_Hand;
/** Trousers and shorts always sit in the two side columns of these textures. */
const isTrousers = ({ j, px, y }) => isLeg(j) || (j <= 3 && y < 0.62 && Math.abs(px - 512) > 170);

const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
const isSkin = ([r, g, b]) => r > g * 1.12 && g > b * 1.03 && r > 60;

/** What a texel is made of: "top" and "bottom" are dyed by the app, "hair" too, null is kept. */
const RULES = {
  Male_Child_01: (t) =>
    t.tile !== "body" || isHand(t.j) || isFoot(t.j) ? null : isTrousers(t) ? "bottom" : "top",
  Female_Child_01: (t) =>
    t.tile !== "body" || isHand(t.j) || isFoot(t.j) ? null : isTrousers(t) ? "bottom" : "top",
  Female_Child_02: ({ j, tile, c }) => {
    if (tile === "head") return c[0] > 45 && c[1] < c[0] * 0.45 ? "bottom" : null;
    return isHand(j) || isFoot(j) ? null : "top";
  },
  Male_Child_02: (t) => {
    if (t.tile !== "body" || isFoot(t.j) || isHand(t.j)) return null;
    if (isTrousers(t)) return t.y > 0.31 ? "bottom" : null;
    return isArm(t.j) && t.c[0] < 125 ? null : "top";
  },
  Sports_Male_01: ({ tile, y, j }) =>
    tile === "body" && !isArm(j) && y > 0.43 && y < 0.565 ? "bottom" : null,
  // A one-piece swimsuit over the original, so everyone is dressed for a family park.
  Sports_Female_01: ({ tile, y, j, x, z }) => {
    if (tile !== "body" || isArm(j)) return null;
    const line = 0.785 + (Math.abs(x) > 0.055 ? 0.03 : z < 0 ? -0.05 : -0.02);
    return y > 0.475 + Math.max(0, Math.abs(x) - 0.05) * 0.35 && y < line ? "top" : null;
  },
  Sports_Male_04: (t) => {
    if (t.tile !== "body" || isFoot(t.j) || isHand(t.j) || isSkin(t.c)) return null;
    if (isTrousers(t)) return t.y > 0.3 ? "bottom" : null;
    return "top";
  },
  Male_Adult_01: (t) => {
    if (t.tile !== "body" || isFoot(t.j) || isHand(t.j)) return null;
    if (isTrousers(t)) return t.y > 0.32 ? "bottom" : null;
    return isArm(t.j) && isSkin(t.c) && t.c[0] - t.c[2] > 38 ? null : "top";
  },
  Female_Adult_06: ({ tile, j, c }) => {
    if (tile === "head") return c[0] > 120 && Math.abs(c[0] - c[2]) < 34 ? "bottom" : null;
    return tile === "body" && !isHand(j) && !isFoot(j) ? "top" : null;
  },
  Security_Male_01: (t) =>
    t.tile !== "body" || isHand(t.j) || isFoot(t.j) ? null : isTrousers(t) ? "bottom" : "top",
  Medical_Female_01: (t) => {
    if (t.tile !== "body" || isHand(t.j) || isFoot(t.j)) return null;
    if (isTrousers(t)) return "bottom";
    return isSkin(t.c) && t.c[0] - t.c[2] > 40 ? null : "top";
  },
  Chef_Female_01: ({ tile, j, c }) =>
    tile !== "body" || isHand(j) || isFoot(j) || lum(c) < 90 || (isSkin(c) && c[0] - c[2] > 45)
      ? null
      : "top",
};
/** The same body in another outfit: a lifeguard's T-shirt and shorts. */
const VARIANTS = {
  Sports_Female_01: {
    guard: ({ tile, y, j, x }) => {
      if (tile !== "body" || isHand(j)) return null;
      if (isArm(j)) return Math.abs(x) < 0.2 ? "top" : null;
      if (y > 0.515) return y < 0.84 - Math.max(0, 0.05 - Math.abs(x)) * 0.5 ? "top" : null;
      return y > 0.36 ? "bottom" : null;
    },
  },
};
const BLOND = ["Female_Child_01", "Sports_Female_01"];
const COVERED = ["Female_Child_02", "Female_Adult_06", "Security_Male_01", "Chef_Female_01"];
const HAIR = (name, { tile, y, z, c }) =>
  tile === "head" &&
  !COVERED.includes(name) &&
  y > 0.885 &&
  (BLOND.includes(name) ? z < 0.02 || y > 0.968 : lum(c) < 92 && (z < 0.05 || y > 0.955));

const TILES = {
  body: { x: 0, y: 0, w: 1024, h: 1024 },
  head: { x: 1024, y: 0, w: 512, h: 512 },
  extra: { x: 1024, y: 512, w: 512, h: 512 },
};
const W = 1536;
const H = 1024;

const readTga = async (file, w, h) => {
  const b = fs.readFileSync(file);
  const t = new TGALoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  return sharp(Buffer.from(t.data.buffer), {
    raw: { width: t.width, height: t.height, channels: 4 },
  })
    .resize(w, h, { fit: "fill" })
    .raw()
    .toBuffer();
};

async function build(name) {
  const dir = path.join(SRC, name);
  const raw = fs.readFileSync(path.join(dir, `${name}.fbx`));
  const root = new FBXLoader().parse(
    raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length),
    "",
  );
  root.updateMatrixWorld(true);
  let mesh;
  root.traverse((o) => {
    if (o.isSkinnedMesh && /hipoly/i.test(o.name)) mesh = o;
  });
  const joints = JOINTS.map((n) => {
    const v = new THREE.Vector3();
    root.traverse((o) => {
      if (o.isBone && o.name.replace(/^Bip\d+_/, "") === n) o.getWorldPosition(v);
    });
    return v.multiplyScalar(0.01);
  });
  // Fingers follow the hand and the face follows the head.
  const jointOf = mesh.skeleton.bones.map((bone) => {
    for (let b = bone; b; b = b.parent) {
      const i = JOINTS.indexOf(b.name.replace(/^Bip\d+_/, ""));
      if (i >= 0) return i;
    }
    return 0;
  });

  const g = mesh.geometry;
  const n = g.attributes.position.count;
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const tileOf = mats.map((m) =>
    /head/i.test(m.name) ? "head" : /body/i.test(m.name) ? "body" : "extra",
  );
  const cutout = mats.map((m) => /opacity/i.test(m.name));
  const tri = new Int8Array(n / 3);
  for (const { start, count, materialIndex } of g.groups)
    tri.fill(materialIndex, start / 3, (start + count) / 3);

  const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  const verts = [];
  const seen = new Map();
  const index = [];
  const cut = [];
  const p = new THREE.Vector3();
  const nn = new THREE.Vector3();
  let height = 0;
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(g.attributes.position, i).applyMatrix4(mesh.matrixWorld);
    p.multiplyScalar(0.01);
    height = Math.max(height, p.y);
    nn.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(normalMatrix).normalize();
    const m = tri[Math.floor(i / 3)];
    const t = TILES[tileOf[m]];
    const wrap = (v) => (v < 0 || v > 1 ? v - Math.floor(v) : v);
    const u = wrap(g.attributes.uv.getX(i));
    const v = wrap(g.attributes.uv.getY(i));
    const weights = new Map();
    for (let k = 0; k < 4; k++) {
      const w = g.attributes.skinWeight.getComponent(i, k);
      if (w <= 0) continue;
      const j = jointOf[g.attributes.skinIndex.getComponent(i, k)];
      weights.set(j, (weights.get(j) ?? 0) + w);
    }
    const top = [...weights].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = top.reduce((s, x) => s + x[1], 0) || 1;
    const vert = {
      p: p.toArray(),
      n: nn.toArray(),
      px: t.x + u * t.w,
      py: t.y + (1 - v) * t.h,
      j: top.map((x) => x[0]),
      w: top.map((x) => x[1] / sum),
      m,
    };
    const key = [
      ...vert.p.map((x) => x.toFixed(4)),
      ...vert.n.map((x) => x.toFixed(1)),
      vert.px.toFixed(1),
      vert.py.toFixed(1),
    ].join();
    let id = seen.get(key);
    if (id === undefined) {
      id = verts.length;
      seen.set(key, id);
      verts.push(vert);
    }
    (cutout[m] ? cut : index).push(id);
  }

  // --- textures -----------------------------------------------------------------
  const color = Buffer.alloc(W * H * 4);
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".tga"));
  const find = (re) => files.find((f) => re.test(f));
  for (const [tile, file] of [
    ["body", find(/body_color/)],
    ["head", find(/head_color/)],
    ["extra", find(/opacity_color|equipment_color/)],
  ]) {
    if (!file) continue;
    const t = TILES[tile];
    const px = await readTga(path.join(dir, file), t.w, t.h);
    for (let y = 0; y < t.h; y++)
      px.copy(color, ((t.y + y) * W + t.x) * 4, y * t.w * 4, (y + 1) * t.w * 4);
  }
  const owner = new Float32Array(W * H * 5); // covered, joint, x, y, z
  const paintTriangles = (list) => {
    for (let i = 0; i < list.length; i += 3) {
      const [a, b, c] = [verts[list[i]], verts[list[i + 1]], verts[list[i + 2]]];
      const x0 = Math.max(0, Math.floor(Math.min(a.px, b.px, c.px)));
      const x1 = Math.min(W - 1, Math.ceil(Math.max(a.px, b.px, c.px)));
      const y0 = Math.max(0, Math.floor(Math.min(a.py, b.py, c.py)));
      const y1 = Math.min(H - 1, Math.ceil(Math.max(a.py, b.py, c.py)));
      const d = (b.py - c.py) * (a.px - c.px) + (c.px - b.px) * (a.py - c.py);
      if (Math.abs(d) < 1e-6 || x1 - x0 > 500) continue;
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const u = ((b.py - c.py) * (x + 0.5 - c.px) + (c.px - b.px) * (y + 0.5 - c.py)) / d;
          const v = ((c.py - a.py) * (x + 0.5 - c.px) + (a.px - c.px) * (y + 0.5 - c.py)) / d;
          const w = 1 - u - v;
          if (u < -0.02 || v < -0.02 || w < -0.02) continue;
          const o = (y * W + x) * 5;
          const near = u > v && u > w ? a : v > w ? b : c;
          owner[o] = 1;
          owner[o + 1] = near.j[0];
          for (let k = 0; k < 3; k++) owner[o + 2 + k] = u * a.p[k] + v * b.p[k] + w * c.p[k];
        }
    }
  };
  paintTriangles(index);

  const dye = async (rule, suffix) => {
    const out = Buffer.from(color);
    const mask = Buffer.alloc(W * H * 3);
    const groups = { top: [], bottom: [], hair: [] };
    for (let i = 0; i < W * H; i++) {
      if (!owner[i * 5]) continue;
      const x = i % W;
      const tile = x < 1024 ? "body" : i / W < 512 ? "head" : "extra";
      const c = [color[i * 4], color[i * 4 + 1], color[i * 4 + 2]];
      const info = {
        tile,
        c,
        px: x,
        j: owner[i * 5 + 1],
        x: owner[i * 5 + 2],
        y: owner[i * 5 + 3] / height,
        z: owner[i * 5 + 4],
      };
      const what = rule(info) ?? (HAIR(name, info) ? "hair" : null);
      if (what) groups[what].push(i);
    }
    ["top", "bottom", "hair"].forEach((key, channel) => {
      const list = groups[key];
      if (list.length === 0) return;
      const mean = list.reduce((s, i) => s + lum(color.subarray(i * 4)), 0) / list.length;
      for (const i of list) {
        // Folds and seams stay; the average becomes a light grey that takes any dye.
        const v = Math.min(255, Math.max(28, (lum(color.subarray(i * 4)) / mean) * 178));
        out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = v;
        mask[i * 3 + channel] = 255;
      }
    });
    // Spread the edges outwards, so distant views do not pick up the black background.
    const covered = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) covered[i] = owner[i * 5];
    for (let pass = 0; pass < 10; pass++) {
      const grown = [];
      for (let y = 1; y < H - 1; y++)
        for (let x = 1; x < W - 1; x++) {
          const i = y * W + x;
          if (covered[i] || (x >= 1024 && y >= 512 && cut.length > 0)) continue;
          const from = [i - 1, i + 1, i - W, i + W].find((k) => covered[k]);
          if (from !== undefined) grown.push([i, from]);
        }
      for (const [i, from] of grown) {
        out.copy(out, i * 4, from * 4, from * 4 + 4);
        mask.copy(mask, i * 3, from * 3, from * 3 + 3);
        covered[i] = 1;
      }
    }
    const image = sharp(out, { raw: { width: W, height: H, channels: 4 } });
    await (cut.length > 0 ? image : image.removeAlpha())
      .webp({ quality: 80, alphaQuality: 70, effort: 6 })
      .toFile(path.join(OUT, `${name}${suffix}.webp`));
    await sharp(mask, { raw: { width: W, height: H, channels: 3 } })
      .resize(W / 2, H / 2)
      .webp({ quality: 60, effort: 6 })
      .toFile(path.join(OUT, `${name}${suffix}_mask.webp`));
  };
  await dye(RULES[name], "");
  for (const [suffix, rule] of Object.entries(VARIANTS[name] ?? {})) await dye(rule, `_${suffix}`);

  // --- levels of detail ------------------------------------------------------------
  await MeshoptSimplifier.ready;
  const positions = new Float32Array(verts.flatMap((v) => v.p));
  const attributes = new Float32Array(verts.flatMap((v) => [...v.n, v.px / W, v.py / H]));
  const full = new Uint32Array(index);
  // Seen from afar, faces fall apart first. So the eyes are simplified on their own, the eyelids
  // stay where they are, and the inside of the mouth, which never shows, is left out.
  const part = (i) => {
    const { px, py } = verts[i];
    if (px < 1024 || py >= 512) return "rest";
    const u = (px - 1024) / 512;
    const v = py / 512;
    return u < 0.21 && v > 0.6 ? "mouth" : u < 0.37 && v > 0.83 ? "eye" : "rest";
  };
  const only = (kind) => {
    const out = [];
    for (let i = 0; i < index.length; i += 3)
      if (part(index[i]) === kind) out.push(index[i], index[i + 1], index[i + 2]);
    return new Uint32Array(out);
  };
  const rest = only("rest");
  const eyes = only("eye");
  const at = (i) => verts[i].p.map((x) => x.toFixed(4)).join();
  const edges = new Map();
  for (let i = 0; i < rest.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const key = [at(rest[i + k]), at(rest[i + ((k + 1) % 3)])].sort().join("|");
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  const rim = new Set([...edges].filter(([, c]) => c === 1).flatMap(([key]) => key.split("|")));
  const centres = [-1, 1].map((side) => {
    const own = [...eyes].filter((i) => Math.sign(verts[i].p[0]) === side);
    return [0, 1, 2].map((k) => own.reduce((s, i) => s + verts[i].p[k], 0) / own.length);
  });
  const lock = new Uint8Array(
    verts.map((v, i) =>
      centres.some((c) => Math.hypot(...c.map((x, k) => x - v.p[k])) < 0.03) && rim.has(at(i))
        ? 1
        : 0,
    ),
  );
  const simplify = (list, triangles, locked) =>
    MeshoptSimplifier.simplifyWithAttributes(
      list,
      positions,
      3,
      attributes,
      5,
      [0.25, 0.25, 0.25, 1.2, 1.2],
      locked,
      triangles * 3,
      0.2,
    )[0];
  const lod = (body, eye) => [...simplify(rest, body, lock), ...simplify(eyes, eye, null)];
  const levels = [full, lod(2500, 96), lod(980, 32)];

  const count = verts.length;
  const scale = 32000 / Math.max(height, ...verts.map((v) => Math.abs(v.p[0])));
  const pos = new Int16Array(count * 4);
  const nor = new Int8Array(count * 4);
  const uv = new Uint16Array(count * 2);
  const ji = new Uint8Array(count * 4);
  const jw = new Uint8Array(count * 4);
  verts.forEach((v, i) => {
    for (let k = 0; k < 3; k++) {
      pos[i * 4 + k] = Math.round(v.p[k] * scale);
      nor[i * 4 + k] = Math.round(v.n[k] * 127);
    }
    uv[i * 2] = Math.round((v.px / W) * 65535);
    uv[i * 2 + 1] = Math.round((1 - v.py / H) * 65535);
    let left = 255;
    v.j.forEach((j, k) => {
      ji[i * 4 + k] = j;
      const w = k === v.j.length - 1 ? left : Math.min(left, Math.round(v.w[k] * 255));
      jw[i * 4 + k] = w;
      left -= w;
    });
  });
  const parts = [
    pos,
    nor,
    uv,
    ji,
    jw,
    ...levels.map((l) => Uint16Array.from(l)),
    Uint16Array.from(cut),
  ];
  const header = {
    height: +height.toFixed(4),
    scale,
    count,
    levels: levels.map((l) => l.length),
    cut: cut.length,
    joints: joints.map((v) => v.toArray().map((x) => +x.toFixed(4))),
  };
  const pad = (b) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]);
  let json = Buffer.from(JSON.stringify(header));
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, " ")]);
  const size = Buffer.alloc(4);
  size.writeUInt32LE(json.length);
  const file = Buffer.concat([
    size,
    json,
    ...parts.map((a) => pad(Buffer.from(a.buffer, a.byteOffset, a.byteLength))),
  ]);
  fs.writeFileSync(path.join(OUT, `${name}.bin`), file);
  console.log(name, count, levels.map((l) => l.length / 3).join("/"), `cut ${cut.length / 3}`);
}

await Promise.all(Object.keys(RULES).map(build));
