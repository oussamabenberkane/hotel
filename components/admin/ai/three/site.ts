import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { POOL_IDS, ZONES, type PoolId, type Rect, type Vec } from "@/lib/ai/site-plan";
import type { Water } from "./water";

/** The hotel and the park: ground, buildings, pools, slides and plants, merged by material. */
const BASE = "/models/ai/";

/** Height of the floors people walk on, and of the water. */
export const FLOOR = 0.08;
export const WATER = -0.02;
export const POOL_DEPTH: Record<PoolId, number> = {
  "grand-bassin": 1.75,
  toboggans: 1.3,
  "bassin-enfants": 0.95,
  riviere: 1.25,
};
export const RIVER = { x: 35, z: 14.5, rx: 8.5, rz: 7.5, ix: 4.7, iz: 3.7 };
/** The platform the slides start from. */
export const TOWER = { x: 49, z: -22, y: 7.2, half: 2.7 };

/** Which pool a point is in, if any. */
export function poolAt(p: Vec): PoolId | null {
  for (const id of POOL_IDS) {
    if (id === "riviere") {
      const dx = p.x - RIVER.x;
      const dz = p.z - RIVER.z;
      const outer = (dx / RIVER.rx) ** 2 + (dz / RIVER.rz) ** 2 < 1;
      const inner = (dx / RIVER.ix) ** 2 + (dz / RIVER.iz) ** 2 < 1;
      if (outer && !inner) return id;
      continue;
    }
    const r = ZONES[id].pool!.rect;
    if (p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1) return id;
  }
  return null;
}

type Skin =
  | "matte"
  | "gloss"
  | "metal"
  | "glass"
  | "glow"
  | "leaf"
  | "grass"
  | "sand"
  | "paving"
  | "deck"
  | "tiles";

type Tex =
  "leafy_grass" | "coast_sand_01" | "large_floor_tiles_02" | "patio_tiles" | "long_white_tiles";
/** Metres covered by one repeat of each texture. */
const TILE: Partial<Record<Skin, number>> = {
  grass: 5,
  sand: 7,
  paving: 5.5,
  deck: 3.6,
  tiles: 2.4,
};

export async function loadGround(anisotropy: number) {
  const loader = new THREE.TextureLoader();
  const load = async (name: Tex) => {
    const [map, normalMap] = await Promise.all([
      loader.loadAsync(`${BASE}${name}.webp`),
      loader.loadAsync(`${BASE}${name}_normal.webp`),
    ]);
    map.colorSpace = THREE.SRGBColorSpace;
    for (const t of [map, normalMap]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = anisotropy;
    }
    return { map, normalMap };
  };
  const [grass, sand, paving, deck, tiles] = await Promise.all([
    load("leafy_grass"),
    load("coast_sand_01"),
    load("large_floor_tiles_02"),
    load("patio_tiles"),
    load("long_white_tiles"),
  ]);
  return { grass, sand, paving, deck, tiles };
}
export type Ground = Awaited<ReturnType<typeof loadGround>>;

const color = new THREE.Color();

/** Collects shapes, then makes one mesh per material. */
class Kit {
  /** Sunbeds by the pools, and the slides, for the people who use them. */
  readonly sunbeds: { x: number; z: number; turn: number }[] = [];
  readonly slides: THREE.CatmullRomCurve3[] = [];
  private readonly parts = new Map<Skin, THREE.BufferGeometry[]>();
  private readonly o = new THREE.Object3D();

  add(skin: Skin, g: THREE.BufferGeometry, tint: string, m?: THREE.Matrix4) {
    if (m) g.applyMatrix4(m);
    const { position, normal } = g.attributes;
    const n = position!.count;
    color.set(tint);
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colors.set([color.r, color.g, color.b], i * 3);
    if (!g.getAttribute("color")) g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const uv = new Float32Array(n * 2);
    const size = TILE[skin] ?? 1;
    for (let i = 0; i < n; i++) {
      const flat = Math.abs(normal!.getY(i)) > 0.5;
      const side = Math.abs(normal!.getX(i)) > 0.5;
      uv[i * 2] = (flat || !side ? position!.getX(i) : position!.getZ(i)) / size;
      uv[i * 2 + 1] = (flat ? -position!.getZ(i) : position!.getY(i)) / size;
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
    for (const key of Object.keys(g.attributes))
      if (!["position", "normal", "uv", "color"].includes(key)) g.deleteAttribute(key);
    g.morphAttributes = {};
    const list = this.parts.get(skin) ?? [];
    list.push(g);
    this.parts.set(skin, list);
  }

  private at(x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) {
    this.o.position.set(x, y, z);
    this.o.rotation.set(rx, ry, rz);
    this.o.updateMatrix();
    return this.o.matrix;
  }

  /** x, z: centre; y: underside. */
  box(
    skin: Skin,
    tint: string,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    ry = 0,
  ) {
    this.add(skin, new THREE.BoxGeometry(w, h, d), tint, this.at(x, y + h / 2, z, ry));
  }
  tilted(
    skin: Skin,
    tint: string,
    w: number,
    h: number,
    d: number,
    p: Vec & { y: number },
    rx: number,
    ry = 0,
  ) {
    this.o.rotation.order = "YXZ";
    this.add(skin, new THREE.BoxGeometry(w, h, d), tint, this.at(p.x, p.y, p.z, ry, rx));
    this.o.rotation.order = "XYZ";
  }
  cyl(
    skin: Skin,
    tint: string,
    r0: number,
    r1: number,
    h: number,
    x: number,
    y: number,
    z: number,
    sides = 16,
  ) {
    this.add(skin, new THREE.CylinderGeometry(r1, r0, h, sides), tint, this.at(x, y + h / 2, z));
  }
  ball(skin: Skin, tint: string, r: number, x: number, y: number, z: number, squash = 1) {
    const g = new THREE.SphereGeometry(r, 14, 10);
    g.scale(1, squash, 1);
    this.add(skin, g, tint, this.at(x, y, z));
  }
  bar(skin: Skin, tint: string, r: number, a: THREE.Vector3, b: THREE.Vector3, sides = 8) {
    const g = new THREE.CylinderGeometry(r, r, a.distanceTo(b), sides);
    const q = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      b.clone().sub(a).normalize(),
    );
    this.add(
      skin,
      g,
      tint,
      new THREE.Matrix4().compose(a.clone().lerp(b, 0.5), q, new THREE.Vector3(1, 1, 1)),
    );
  }
  floor(skin: Skin, tint: string, shape: THREE.Shape, y: number) {
    const g = new THREE.ShapeGeometry(shape, 48);
    g.rotateX(-Math.PI / 2);
    g.translate(0, y, 0);
    this.add(skin, g, tint);
  }

  build(ground: Ground): THREE.Mesh[] {
    return [...this.parts].map(([skin, list]) => {
      const geometry = mergeGeometries(list)!;
      for (const g of list) g.dispose();
      const mesh = new THREE.Mesh(geometry, SKINS[skin](ground));
      const flat = skin === "grass" || skin === "sand" || skin === "paving" || skin === "deck";
      mesh.castShadow = !flat && skin !== "glass" && skin !== "glow";
      mesh.receiveShadow = skin !== "glow";
      mesh.name = skin;
      return mesh;
    });
  }
}

const textured = (
  t: { map: THREE.Texture; normalMap: THREE.Texture },
  roughness: number,
  depth = 0.7,
) =>
  new THREE.MeshStandardMaterial({
    ...t,
    vertexColors: true,
    roughness,
    normalScale: new THREE.Vector2(depth, depth),
  });
const SKINS: Record<Skin, (g: Ground) => THREE.MeshStandardMaterial> = {
  matte: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }),
  gloss: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28 }),
  metal: () =>
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.85 }),
  glass: () =>
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.05,
      metalness: 0.2,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    }),
  glow: () =>
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      emissive: "#ffd9a0",
      emissiveIntensity: 0,
    }),
  leaf: () =>
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }),
  grass: (g) => textured(g.grass, 0.95),
  sand: (g) => textured(g.sand, 0.95, 0.5),
  paving: (g) => textured(g.paving, 0.8),
  deck: (g) => textured(g.deck, 0.74),
  tiles: (g) => textured(g.tiles, 0.35, 0.4),
};

// --- shapes in plan ----------------------------------------------------------------

const rectPath = <T extends THREE.Path>(p: T, r: Rect): T => {
  p.moveTo(r.x0, -r.z0);
  p.lineTo(r.x1, -r.z0);
  p.lineTo(r.x1, -r.z1);
  p.lineTo(r.x0, -r.z1);
  p.closePath();
  return p;
};
const rectShape = (r: Rect) => rectPath(new THREE.Shape(), r);
const ellipse = <T extends THREE.Path>(p: T, rx: number, rz: number): T => {
  p.absellipse(RIVER.x, -RIVER.z, rx, rz, 0, Math.PI * 2, false, 0);
  return p;
};
const RECT_POOLS = ["grand-bassin", "toboggans", "bassin-enfants"] as const;

function withPools(shape: THREE.Shape, only?: PoolId): THREE.Shape {
  for (const id of RECT_POOLS)
    if (!only || only === id) shape.holes.push(rectPath(new THREE.Path(), ZONES[id].pool!.rect));
  if (!only || only === "riviere") shape.holes.push(ellipse(new THREE.Path(), RIVER.rx, RIVER.rz));
  return shape;
}

// --- the model -----------------------------------------------------------------------

const WHITE = "#f1ede4";
const TRIM = "#e2dccf";
const BLUE = "#2b6f94";
const WOOD = "#a9794d";
const STEEL = "#c5ced3";

function walls(k: Kit, r: Rect, door: Vec, height = 2.75) {
  const t = 0.3;
  const gap = 1.35;
  const run = (x0: number, x1: number, z0: number, z1: number, windows: boolean) => {
    const along = x1 - x0 > z1 - z0;
    const length = along ? x1 - x0 : z1 - z0;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const w = along ? length : t;
    const d = along ? t : length;
    if (length < 0.2) return;
    if (!windows || length < 5) k.box("matte", WHITE, w, height, d, cx, 0, cz);
    else {
      // A sill, a lintel, and piers between the panes.
      k.box("matte", WHITE, w, 0.95, d, cx, 0, cz);
      k.box("matte", WHITE, w, height - 2.1, d, cx, 2.1, cz);
      const n = Math.max(1, Math.round(length / 3.2));
      const step = length / n;
      for (let i = 0; i <= n; i++) {
        const at = -length / 2 + i * step;
        const s = i === 0 || i === n ? 0.5 : 1.3;
        const o = i === 0 ? at + s / 2 : i === n ? at - s / 2 : at;
        k.box(
          "matte",
          WHITE,
          along ? s : t,
          1.15,
          along ? t : s,
          along ? cx + o : cx,
          0.95,
          along ? cz : cz + o,
        );
      }
      k.box("glass", "#bfe0ea", along ? length : 0.05, 1.15, along ? 0.05 : length, cx, 0.95, cz);
    }
    k.box("matte", TRIM, w + 0.08, 0.1, d + 0.08, cx, height, cz);
  };
  run(r.x0 - t / 2, r.x0 + t / 2, r.z0, r.z1, true);
  run(r.x1 - t / 2, r.x1 + t / 2, r.z0, r.z1, true);
  for (const z of [r.z0, r.z1]) {
    if (Math.abs(z - door.z) < 0.6) {
      run(r.x0, door.x - gap, z - t / 2, z + t / 2, false);
      run(door.x + gap, r.x1, z - t / 2, z + t / 2, false);
      for (const s of [-1, 1]) k.box("matte", BLUE, 0.12, 2.3, 0.36, door.x + s * gap, 0, z);
    } else run(r.x0, r.x1, z - t / 2, z + t / 2, true);
  }
}

function chair(k: Kit, x: number, z: number, turn: number, tint: string) {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  k.box("matte", tint, 0.5, 0.07, 0.5, x, 0.5, z, turn);
  k.box("matte", tint, 0.5, 0.55, 0.06, x - s * 0.24, 0.55, z - c * 0.24, turn);
  k.box("metal", STEEL, 0.4, 0.45, 0.4, x, 0.06, z, turn);
}

function hotel(k: Kit) {
  const rooms = ZONES.chambres.rect;
  k.floor("deck", "#e9dcc8", rectShape(rooms), 0.05);
  const depth = (rooms.z1 - rooms.z0) / 5;
  // Private rooms stay closed: no camera looks inside, so the model does not either.
  for (const side of [-1, 1]) {
    const x = side < 0 ? -53.25 : -38.75;
    const outer = side < 0 ? rooms.x0 : rooms.x1;
    const inner = side < 0 ? -48.5 : -43.5;
    k.box("matte", WHITE, 9.5, 3.5, rooms.z1 - rooms.z0, x, 0, (rooms.z0 + rooms.z1) / 2);
    k.box(
      "matte",
      "#cfc8ba",
      9.1,
      0.06,
      rooms.z1 - rooms.z0 - 0.4,
      x,
      3.5,
      (rooms.z0 + rooms.z1) / 2,
    );
    for (const z of [rooms.z0, rooms.z1]) k.box("matte", TRIM, 9.7, 0.45, 0.25, x, 3.4, z);
    for (const e of [outer, inner])
      k.box("matte", TRIM, 0.25, 0.45, 23.2, e, 3.4, (rooms.z0 + rooms.z1) / 2);
    for (let i = 0; i < 5; i++) {
      const z = rooms.z0 + depth * (i + 0.5);
      k.box("matte", WOOD, 0.1, 2.2, 1.05, inner + side * -0.05, 0.05, z);
      k.box("metal", "#d9b15c", 0.12, 0.05, 0.16, inner + side * -0.12, 1.1, z + 0.35);
      // Balcony, window and blue shutters on the outside.
      k.box("glow", "#dfeef2", 0.08, 1.5, 1.7, outer + side * 0.04, 0.95, z);
      for (const s of [-1, 1])
        k.box("matte", BLUE, 0.1, 1.6, 0.6, outer + side * 0.08, 0.9, z + s * 1.2);
      k.box("matte", TRIM, 1.1, 0.12, 3.2, outer + side * 0.6, 0.35, z);
      k.box("glass", "#bfe0ea", 0.05, 0.85, 3.2, outer + side * 1.12, 0.45, z);
      if (i % 2 === 0) {
        k.box("metal", STEEL, 1.1, 0.75, 0.8, x + side * 2.6, 3.56, z);
        k.cyl("matte", "#4a5257", 0.3, 0.3, 0.04, x + side * 2.6, 4.31, z);
      }
      for (const s of [-1.35, 0, 1.35])
        k.tilted("gloss", "#14263c", 1.2, 0.06, 2, { x: x - side * 0.6 + s, y: 4, z }, -0.32);
    }
  }
  k.box("matte", "#8a3b34", 1.6, 0.02, 22, -46, 0.06, -15.5);

  for (const id of ["restaurant", "cuisine", "reception", "spa", "buanderie"] as const) {
    const zone = ZONES[id];
    const wet = id === "cuisine" || id === "buanderie";
    k.floor(
      wet ? "tiles" : "deck",
      wet ? "#ffffff" : id === "spa" ? "#efe6d8" : "#d9c3a3",
      rectShape(zone.rect),
      0.05,
    );
    walls(k, zone.rect, zone.door);
  }
  // Restaurant.
  [
    [-28, -10.8],
    [-20.6, -11.6],
    [-24, -14.2],
    [-27, -7],
    [-21.4, -7.2],
    [-29, -14.6],
  ].forEach(([x, z], i) => {
    k.cyl("matte", "#fbf8f2", 0.82, 0.8, 0.06, x!, 0.8, z!, 24);
    k.cyl("matte", "#efe8da", 0.86, 0.8, 0.28, x!, 0.54, z!, 24);
    k.cyl("metal", STEEL, 0.08, 0.08, 0.6, x!, 0.05, z!, 8);
    for (let n = 0; n < 4; n++) {
      const a = (n / 4) * Math.PI * 2 + i;
      chair(
        k,
        x! + Math.sin(a) * 1.15,
        z! + Math.cos(a) * 1.15,
        a + Math.PI,
        i % 2 ? "#3f6f7f" : "#c98f5b",
      );
      k.cyl(
        "gloss",
        "#ffffff",
        0.14,
        0.17,
        0.03,
        x! + Math.sin(a) * 0.5,
        0.86,
        z! + Math.cos(a) * 0.5,
        14,
      );
    }
    k.cyl("glass", "#d5eef5", 0.05, 0.04, 0.28, x!, 0.86, z!, 8);
  });
  // The emergency exit, on the side wall.
  k.box("matte", "#3c7d5a", 0.34, 2.15, 1.3, -17, 0.05, -10);
  k.box("metal", STEEL, 0.42, 0.06, 0.9, -17, 1.05, -10);
  k.box("gloss", "#0f9d58", 0.1, 0.3, 0.75, -17.22, 2.32, -10);
  // Kitchen: stoves, hood, worktops, fridges.
  k.box("metal", STEEL, 11, 0.9, 0.85, -25, 0.05, -26.3);
  k.box("metal", "#8f999e", 3.6, 0.12, 0.85, -27, 0.95, -26.3);
  for (const x of [-28.2, -27.4, -26.6, -25.8])
    k.cyl("matte", "#23282b", 0.24, 0.24, 0.05, x, 1.07, -26.3, 18);
  k.box("metal", STEEL, 4.2, 0.55, 1.1, -27, 2.35, -26.25);
  k.box("metal", STEEL, 4.6, 0.9, 1, -23.4, 0.05, -22);
  k.box("metal", STEEL, 1.1, 2.1, 0.9, -18.2, 0.05, -26.2);
  k.box("metal", STEEL, 1.1, 2.1, 0.9, -19.5, 0.05, -26.2);
  for (const x of [-24.6, -23.4, -22.2])
    k.cyl("metal", "#aab4b9", 0.2, 0.22, 0.24, x, 0.95, -22, 14);
  // Reception.
  k.box("matte", WOOD, 7, 1.05, 0.9, -51, 0.05, 14.6);
  k.box("gloss", "#f4f1ea", 7.2, 0.07, 1.1, -51, 1.1, 14.6);
  for (const x of [-53, -49.6])
    k.tilted("gloss", "#1a2227", 0.55, 0.36, 0.04, { x, y: 1.4, z: 14.5 }, -0.2);
  for (const [x, z, a] of [
    [-55.4, 8.4, Math.PI / 2],
    [-46.4, 8.4, -Math.PI / 2],
  ] as const) {
    k.box("matte", "#3f6f7f", 2.4, 0.42, 0.95, x, 0.1, z, a);
    k.box("matte", "#38636f", 2.4, 0.5, 0.25, x - Math.sin(a) * 0.4, 0.45, z, a);
    k.box("matte", "#e8dcc4", 0.55, 0.12, 0.6, x + Math.sin(a) * 0.05, 0.52, z + 0.5, a);
  }
  k.box("matte", "#cbb591", 4.5, 0.02, 2.6, -51, 0.055, 9.2);
  // Spa lounge.
  k.box("matte", "#cbb591", 3, 0.95, 0.9, -38.6, 0.05, 15.6);
  k.box("gloss", "#f4f1ea", 3.2, 0.07, 1.05, -38.6, 1, 15.6);
  for (const x of [-34.5, -32.6, -30.7]) sunbed(k, x, 14.8, 0, "#e7efe9");
  // Laundry.
  for (const x of [-24.4, -22.9, -21.4, -19.9, -18.4]) {
    k.box("gloss", "#eef2f3", 1.25, 1.35, 1.1, x, 0.05, 17);
    const g = new THREE.CylinderGeometry(0.36, 0.36, 0.08, 20);
    g.rotateX(Math.PI / 2);
    g.translate(x, 0.72, 16.42);
    k.add("gloss", g, "#27414e");
  }
  for (const [x, z] of [
    [-24, 8],
    [-17.4, 12.4],
  ] as const) {
    k.box("metal", STEEL, 1.4, 0.8, 0.8, x, 0.2, z);
    k.box("matte", "#ffffff", 1.3, 0.35, 0.7, x, 0.95, z);
  }
  for (const [x, z] of [
    [-57.2, 5],
    [-44.8, 17.2],
    [-40.2, 5],
    [-29.8, 5],
    [-30.2, -5],
    [-17.9, -16.2],
    [-44.4, -4.8],
    [-47.6, -4.8],
  ] as const) {
    k.cyl("matte", "#b8694a", 0.26, 0.36, 0.5, x, 0.05, z);
    k.ball("leaf", "#4e7a45", 0.5, x, 0.95, z, 1.2);
  }
}

function sunbed(k: Kit, x: number, z: number, turn: number, tint: string) {
  const g = (dx: number, dz: number) => ({
    x: x + dx * Math.cos(turn) + dz * Math.sin(turn),
    z: z - dx * Math.sin(turn) + dz * Math.cos(turn),
  });
  const seat = g(0, 0.35);
  k.box("matte", "#f6f4ef", 0.74, 0.08, 1.35, seat.x, 0.32, seat.z, turn);
  k.box("matte", tint, 0.68, 0.09, 1.33, seat.x, 0.4, seat.z, turn);
  const back = g(0, -0.6);
  k.tilted("matte", "#f6f4ef", 0.74, 0.07, 0.8, { ...back, y: 0.56 }, 0.62, turn);
  k.tilted("matte", tint, 0.68, 0.09, 0.78, { ...back, y: 0.63 }, 0.62, turn);
  for (const dx of [-0.32, 0.32])
    for (const dz of [-0.15, 0.95]) {
      const p = g(dx, dz);
      k.box("metal", STEEL, 0.05, 0.28, 0.05, p.x, 0.05, p.z);
    }
}

function parasol(k: Kit, x: number, z: number, a: string, b: string) {
  k.cyl("metal", "#d8dfe2", 0.035, 0.035, 2.5, x, 0.05, z, 8);
  k.cyl("matte", "#c9ccca", 0.26, 0.2, 0.12, x, 0.05, z, 12);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const p = (j: number, r: number, y: number) => {
      const t = (j / n) * Math.PI * 2;
      return [x + Math.cos(t) * r, y, z + Math.sin(t) * r];
    };
    const g = new THREE.BufferGeometry();
    const top = [x, 2.75, z];
    const [m0, m1, e0, e1, h0, h1] = [
      p(i, 0.85, 2.5),
      p(i + 1, 0.85, 2.5),
      p(i, 1.5, 2.2),
      p(i + 1, 1.5, 2.2),
      p(i, 1.52, 2.02),
      p(i + 1, 1.52, 2.02),
    ];
    const face = [top, m1, m0, m0, m1, e0, m1, e1, e0, e0, e1, h0, e1, h1, h0].flat() as number[];
    g.setAttribute("position", new THREE.Float32BufferAttribute(face, 3));
    g.computeVertexNormals();
    k.add("leaf", g, i % 2 ? a : b);
  }
}

/** An open flume: a U-shaped section swept along the curve. */
function flume(k: Kit, tint: string, points: [number, number, number][]) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  k.slides.push(curve);
  const steps = 90;
  const ribs = 12;
  const position: number[] = [];
  const index: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3();
  const top = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    const at = curve.getPointAt(i / steps);
    const way = curve.getTangentAt(i / steps);
    side.crossVectors(way, up).normalize();
    top.crossVectors(side, way).normalize();
    for (const r of [0.72, 0.8])
      for (let j = 0; j <= ribs; j++) {
        const a = Math.PI * (1.02 * (j / ribs) - 0.01);
        const p = at
          .clone()
          .addScaledVector(side, Math.cos(a) * r)
          .addScaledVector(top, 0.45 - Math.sin(a) * r);
        position.push(p.x, p.y, p.z);
      }
  }
  const row = (ribs + 1) * 2;
  for (let i = 0; i < steps; i++)
    for (let j = 0; j < ribs; j++) {
      const a = i * row + j;
      const b = a + row;
      index.push(a, a + 1, b, b, a + 1, b + 1);
      const c = a + ribs + 1;
      const d = c + row;
      index.push(c, d, c + 1, d, d + 1, c + 1);
    }
  for (let i = 0; i < steps; i++)
    for (const j of [0, ribs]) {
      const a = i * row + j;
      const c = a + ribs + 1;
      index.push(a, a + row, c, a + row, c + row, c, a, c, a + row, a + row, c, c + row);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  k.add("gloss", g, tint);
  // Water running down the middle.
  const film = new THREE.TubeGeometry(curve, steps, 0.34, 6);
  film.translate(0, -0.12, 0);
  k.add("glass", film, "#c9f1fb");
  for (const u of [0.16, 0.34, 0.52, 0.7, 0.86]) {
    const p = curve.getPointAt(u);
    if (p.y > 1) k.cyl("metal", "#dfe5e8", 0.09, 0.09, p.y - 0.4, p.x, -0.1, p.z, 10);
  }
}

function park(k: Kit) {
  const gate = ZONES["accueil-parc"];
  k.floor("deck", "#e9dcc8", rectShape(gate.rect), 0.05);
  walls(k, gate.rect, gate.door);
  k.box("matte", BLUE, 5, 1.05, 0.8, -5, 0.05, 12.8);
  k.box("gloss", "#f4f1ea", 5.2, 0.07, 1, -5, 1.1, 12.8);
  for (const x of [-6.8, -5, -3.2]) k.cyl("metal", STEEL, 0.14, 0.14, 1, x, 0.05, 6.6, 12);
  for (const x of [-5.9, -4.1]) k.box("glass", "#bfe0ea", 1.3, 0.75, 0.04, x, 0.25, 6.6);

  for (const id of RECT_POOLS) {
    k.floor("deck", "#fff6e6", withPools(rectShape(ZONES[id].rect), id), 0.06);
    const r = ZONES[id].pool!.rect;
    const rim = 0.42;
    const y = 0.02;
    const w = r.x1 - r.x0 + rim * 2;
    k.box("gloss", "#f2f0ea", w, 0.12, rim, (r.x0 + r.x1) / 2, y, r.z0 - rim / 2);
    k.box("gloss", "#f2f0ea", w, 0.12, rim, (r.x0 + r.x1) / 2, y, r.z1 + rim / 2);
    k.box("gloss", "#f2f0ea", rim, 0.12, r.z1 - r.z0, r.x0 - rim / 2, y, (r.z0 + r.z1) / 2);
    k.box("gloss", "#f2f0ea", rim, 0.12, r.z1 - r.z0, r.x1 + rim / 2, y, (r.z0 + r.z1) / 2);
    // Ladders on two sides.
    for (const [x, s] of [
      [r.x0, 1],
      [r.x1, -1],
    ] as const)
      for (const dz of [-0.28, 0.28]) {
        const z = r.z0 + 2.4 + dz;
        const path = new THREE.CatmullRomCurve3([
          new THREE.Vector3(x - s * 0.5, 0.1, z),
          new THREE.Vector3(x - s * 0.35, 0.85, z),
          new THREE.Vector3(x + s * 0.12, 0.8, z),
          new THREE.Vector3(x + s * 0.18, -0.5, z),
        ]);
        k.add("metal", new THREE.TubeGeometry(path, 16, 0.028, 6), STEEL);
      }
  }
  k.floor("deck", "#fff6e6", withPools(rectShape(ZONES.riviere.rect), "riviere"), 0.06);
  const lip = ellipse(new THREE.Shape(), RIVER.rx + 0.42, RIVER.rz + 0.42);
  lip.holes.push(ellipse(new THREE.Path(), RIVER.rx, RIVER.rz));
  k.floor("gloss", "#f2f0ea", lip, 0.13);
  const island = ellipse(new THREE.Shape(), RIVER.ix, RIVER.iz);
  k.floor("grass", "#ffffff", island, 0.14);
  const shoulder = ellipse(new THREE.Shape(), RIVER.ix + 0.05, RIVER.iz + 0.05);
  shoulder.holes.push(ellipse(new THREE.Path(), RIVER.ix - 0.35, RIVER.iz - 0.35));
  k.floor("gloss", "#d9d3c4", shoulder, 0.16);
  for (const [x, z, s] of [
    [31.8, 15.6, 0.7],
    [32.6, 16.2, 0.5],
    [38, 13, 0.8],
    [37.2, 12.4, 0.5],
    [34.6, 12.2, 0.55],
  ] as const) {
    const rock = new THREE.IcosahedronGeometry(s, 1);
    rock.scale(1.2, 0.8, 1);
    rock.rotateY(x * 3);
    rock.translate(x, 0.25, z);
    k.add("matte", rock, "#a89f90");
  }

  const RED = "#e4572e";
  const TEAL = "#1f7a94";
  (
    [
      [-7.6, -23, RED],
      [-7.6, -19.8, TEAL],
      [-7.6, -12.4, RED],
      [16.6, -22.6, TEAL],
      [16.6, -19.4, RED],
      [1, -26.6, TEAL],
      [6, -26.6, RED],
      [11, -26.6, TEAL],
      [5.2, 18.8, RED],
      [18.6, 16.6, TEAL],
      [25.2, 21.6, RED],
      [44.6, 21.8, TEAL],
      [44.8, 7.2, RED],
    ] as const
  ).forEach(([x, z, tint], i) => {
    parasol(k, x, z, tint, "#fbf7ee");
    const turn = z < -26 ? 0 : x < 10 && z < 0 ? Math.PI / 2 : z < 0 ? -Math.PI / 2 : i * 1.3;
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    for (const d of [-1, 1]) {
      const bed = { x: x + c * d * 0.75, z: z - s * d * 0.75, turn };
      k.sunbeds.push(bed);
      sunbed(k, bed.x, bed.z, turn, i % 2 ? "#dfe9ec" : "#f3dcb8");
    }
  });

  // Lifeguard chairs.
  for (const [x, z, turn] of [
    [5, -26.4, 0],
    [-6.8, -9.6, Math.PI / 2],
    [41.6, -17.4, -Math.PI / 2],
    [18.8, 9.4, -Math.PI / 2],
  ] as const) {
    for (const dx of [-0.42, 0.42])
      for (const dz of [-0.4, 0.4])
        k.cyl("matte", "#fbf7ee", 0.05, 0.05, 1.7, x + dx, 0.05, z + dz, 6);
    k.box("matte", "#d1392a", 1, 0.08, 0.95, x, 1.7, z, turn);
    k.box(
      "matte",
      "#d1392a",
      1,
      0.75,
      0.08,
      x - Math.sin(turn) * 0.45,
      1.75,
      z - Math.cos(turn) * 0.45,
      turn,
    );
    for (const y of [0.45, 0.85, 1.25])
      k.box(
        "matte",
        "#fbf7ee",
        0.84,
        0.05,
        0.06,
        x + Math.sin(turn) * 0.42,
        y,
        z + Math.cos(turn) * 0.42,
        turn,
      );
  }

  // The slide tower: posts, two platforms, railings, stairs and a canopy.
  const { x: tx, z: tz, y: ty, half } = TOWER;
  for (const dx of [-half + 0.15, half - 0.15])
    for (const dz of [-half + 0.15, half - 0.15])
      k.box("metal", "#dfe5e8", 0.22, 10, 0.22, tx + dx, 0, tz + dz);
  for (const y of [3.6, ty - 0.16]) k.box("matte", "#b98d60", half * 2, 0.16, half * 2, tx, y, tz);
  for (const y of [3.76, ty])
    for (const h of [0.5, 1.05]) {
      k.box("metal", STEEL, half * 2, 0.05, 0.05, tx, y + h, tz - half + 0.05);
      k.box("metal", STEEL, half * 2 - 1.6, 0.05, 0.05, tx - 0.8, y + h, tz + half - 0.05);
      k.box("metal", STEEL, 0.05, 0.05, half * 2, tx + half - 0.05, y + h, tz);
    }
  const roof = new THREE.ConeGeometry(half * 1.6, 1.5, 4, 1);
  roof.rotateY(Math.PI / 4);
  roof.translate(tx, 10.7, tz);
  k.add("matte", roof, "#e4572e");
  const steps = 26;
  for (let i = 0; i < steps; i++) {
    const y = ((i + 1) / steps) * ty;
    k.box(
      "matte",
      "#c9a06f",
      1.5,
      0.08,
      0.36,
      tx + half - 0.8,
      y - 0.08,
      tz + half + 0.1 + (steps - i) * 0.34,
    );
  }
  const foot = new THREE.Vector3(0, 0.1, tz + half + 0.2 + steps * 0.34);
  const landing = new THREE.Vector3(0, ty, tz + half);
  for (const dx of [-0.78, 0.78]) {
    const x = tx + half - 0.8 + dx;
    k.bar("metal", "#dfe5e8", 0.09, foot.clone().setX(x), landing.clone().setX(x));
    const rail = new THREE.Vector3(0, 1, 0);
    k.bar("metal", STEEL, 0.035, foot.clone().setX(x).add(rail), landing.clone().setX(x).add(rail));
  }
  flume(k, "#ef6a3c", [
    [46.4, 7, -23.4],
    [42, 6.2, -26],
    [36, 4.8, -26.4],
    [30, 3.2, -25],
    [29.4, 1.6, -21.6],
    [31, 0.35, -18.4],
  ]);
  flume(k, "#1286a8", [
    [46.4, 6.9, -22],
    [43, 5.8, -21],
    [44, 4.6, -17.6],
    [47.4, 3.4, -16],
    [45.4, 2.1, -13],
    [41.4, 1, -13.6],
    [38.6, 0.35, -14.4],
  ]);
  flume(k, "#f6f3ea", [
    [46.4, 7, -21],
    [42, 4.6, -20.4],
    [38, 2.2, -19.4],
    [35.6, 0.35, -17.6],
  ]);

  // Technical room: tanks, pipes, valves and the store of treatment products.
  const tech = ZONES.technique;
  k.floor("paving", "#e8ecee", rectShape(tech.rect), 0.05);
  walls(k, tech.rect, tech.door);
  for (const x of [52, 54.5, 57]) {
    const tint = x === 57 ? "#e3b23c" : "#7fa9ba";
    k.cyl("gloss", tint, 0.95, 0.95, 2, x, 0.25, 12.8, 28);
    k.ball("gloss", tint, 0.95, x, 2.25, 12.8, 0.42);
    k.cyl("metal", "#8f999e", 1, 1, 0.12, x, 0.15, 12.8, 28);
    k.cyl("metal", "#8f999e", 0.97, 0.97, 0.07, x, 1.2, 12.8, 28);
    k.bar(
      "metal",
      "#a9b4ba",
      0.09,
      new THREE.Vector3(x, 0.55, 11.9),
      new THREE.Vector3(x, 0.55, 11.1),
    );
    const wheel = new THREE.TorusGeometry(0.22, 0.035, 6, 18);
    wheel.translate(x, 1, 11.1);
    k.add("gloss", wheel, "#c0271a");
    k.bar(
      "metal",
      "#a9b4ba",
      0.05,
      new THREE.Vector3(x, 0.55, 11.1),
      new THREE.Vector3(x, 1, 11.1),
    );
  }
  k.bar(
    "metal",
    "#a9b4ba",
    0.11,
    new THREE.Vector3(51, 0.55, 11.1),
    new THREE.Vector3(58.4, 0.55, 11.1),
  );
  k.box("metal", STEEL, 0.7, 1.9, 3, 58.5, 0.05, 7.6);
  for (const y of [0.35, 1, 1.6])
    for (const z of [6.6, 7.2, 7.8, 8.4])
      k.box("gloss", y === 1 ? "#2f6fb0" : "#f0f2f0", 0.4, 0.42, 0.36, 58.05, y, z);
  for (let i = 0; i < 7; i++)
    k.box(
      "matte",
      i % 2 ? "#1c1f21" : "#f2c230",
      0.43,
      0.02,
      0.35,
      53 + i * 0.43 + 0.2,
      0.062,
      4.6,
    );
}

function outside(k: Kit) {
  const land: Rect = { x0: -190, x1: 190, z0: -31, z1: 150 };
  k.floor("grass", "#f3ffe6", withPools(rectShape(land)), 0);
  // The beach slopes down into the sea.
  const beach = new THREE.PlaneGeometry(380, 9, 1, 1);
  beach.rotateX(-Math.PI / 2 + 0.13);
  beach.translate(0, -0.56, -35.4);
  k.add("sand", beach, "#fff3da");
  k.floor("sand", "#fff3da", rectShape({ x0: -190, x1: 190, z0: -31.4, z1: -29.4 }), 0.012);
  k.floor("paving", "#f4eee2", rectShape({ x0: -62, x1: 62, z0: -4, z1: 4 }), 0.03);
  for (const x of [-42.5, -27.5])
    k.floor("paving", "#f4eee2", rectShape({ x0: x - 1.4, x1: x + 1.4, z0: 4, z1: 21 }), 0.03);
  k.floor("paving", "#f4eee2", rectShape({ x0: 47, x1: 52.5, z0: -11, z1: -4 }), 0.03);
  // The road and the car park behind the hotel.
  k.floor("matte", "#51565a", rectShape({ x0: -190, x1: 190, z0: 34, z1: 41 }), 0.02);
  for (let x = -90; x < 90; x += 6) k.box("matte", "#e9e6dc", 2.6, 0.01, 0.14, x, 0.022, 37.5);
  // Hedges around the site.
  for (let x = -62; x <= 62; x += 2.1) {
    if (Math.abs(x + 5) < 6) continue;
    k.ball(
      "leaf",
      x % 4 < 2 ? "#476f3e" : "#547d47",
      1.25,
      x,
      0.35,
      29.6 + Math.sin(x) * 0.2,
      0.78,
    );
  }
  for (let z = 6; z < 27; z += 1.9) k.ball("leaf", "#4c7542", 0.85, -12, 0.35, z, 0.8);
  // Lamp posts.
  for (let x = -56; x <= 56; x += 14)
    for (const z of [-3.6, 3.6]) {
      const at = x + (z > 0 ? 7 : 0);
      if (at > 58) continue;
      k.cyl("metal", "#3d474c", 0.07, 0.05, 3.3, at, 0, z, 8);
      k.ball("glow", "#fff7e8", 0.24, at, 3.42, z);
    }
  for (const [x, z] of [
    [-9, 2.6],
    [22, -2.8],
    [-32, 2.7],
    [23, 2.8],
  ] as const) {
    k.box("matte", WOOD, 1.9, 0.08, 0.5, x, 0.46, z);
    for (const s of [-0.75, 0.75]) k.box("metal", "#3d474c", 0.08, 0.44, 0.45, x + s, 0.03, z);
  }
}

/** A palm: a slightly bent trunk and arched fronds. */
function palmGeometry(): THREE.BufferGeometry {
  const k: THREE.BufferGeometry[] = [];
  const paint = (g: THREE.BufferGeometry, tint: string) => {
    const n = g.attributes.position!.count;
    color.set(tint);
    g.setAttribute(
      "color",
      new THREE.BufferAttribute(
        Float32Array.from({ length: n * 3 }, (_, i) => color.toArray()[i % 3]!),
        3,
      ),
    );
    g.deleteAttribute("uv");
    k.push(g);
  };
  for (let i = 0; i < 9; i++) {
    const g = new THREE.CylinderGeometry(0.17 - i * 0.008, 0.2 - i * 0.008, 0.56, 9);
    g.translate(0.02 * i * i * 0.35, 0.27 + i * 0.53, 0);
    paint(g, i % 2 ? "#8d7355" : "#7d6549");
  }
  const topX = 0.45;
  const topY = 5;
  for (let f = 0; f < 17; f++) {
    const turn = (f / 17) * Math.PI * 2 + (f % 2) * 0.15;
    const lift = [1.15, 0.6, 0.15][f % 3]!;
    const long = 2.55 + (f % 4) * 0.12;
    const rib = (u: number) => {
      const out = u * long;
      return { out, y: lift * out - u * u * (1.75 + lift * 0.95) };
    };
    const position: number[] = [];
    const leaves = 19;
    for (let i = 1; i <= leaves; i++) {
      const u = i / leaves;
      const a = rib(u - 0.035);
      const b = rib(u + 0.012);
      const span = Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.13)) * 0.78 + 0.08;
      // Thin leaflets on both sides, pointing outwards and hanging a little.
      for (const s of [-1, 1]) {
        const tip = rib(Math.min(1.02, u + 0.13));
        position.push(a.out, a.y, 0, b.out, b.y, 0, tip.out, tip.y - span * 0.5, span * s);
      }
    }
    for (let i = 0; i < 6; i++) {
      const a = rib(i / 6);
      const b = rib((i + 1) / 6);
      const w = 0.035 * (1 - i / 7);
      position.push(a.out, a.y, -w, b.out, b.y, 0, a.out, a.y, w);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    g.computeVertexNormals();
    // Leaves catch the light of the sky: normals lean upwards.
    const n = g.attributes.normal!;
    for (let i = 0; i < n.count; i++) {
      const v = new THREE.Vector3(n.getX(i) * 0.5, Math.abs(n.getY(i)) + 0.6, n.getZ(i) * 0.5);
      v.normalize();
      n.setXYZ(i, v.x, v.y, v.z);
    }
    g.setIndex(Array.from({ length: position.length / 3 }, (_, i) => i));
    g.rotateY(turn);
    g.translate(topX, topY, 0);
    g.setAttribute(
      "uv",
      new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2),
    );
    paint(g, ["#3f6b2c", "#55833a", "#6d9446"][f % 3]!);
  }
  return mergeGeometries(k)!;
}

const PALMS: readonly [number, number, number][] = [
  [-61, -20, 1],
  [-61, -10, 0.85],
  [-32.5, -24, 0.9],
  [-32.5, -13, 0.8],
  [-14, -24, 1],
  [-13, -12, 0.9],
  [-59, 19, 0.95],
  [-43.2, 28, 1.05],
  [-31, 28, 0.95],
  [-14, 27.6, 1],
  [-12, 5.4, 0.8],
  [2, 25, 0.95],
  [10, 26, 1.05],
  [20, 25.4, 0.9],
  [21.6, -26, 0.95],
  [21.6, -8, 0.8],
  [22, 12, 0.85],
  [48, 21, 1],
  [55, 23, 1.1],
  [60.6, -8, 0.9],
  [60.5, -24, 1],
  [33.4, 13.9, 0.72],
  [36.6, 15.6, 0.85],
  [-80, 12, 1.1],
  [-76, -14, 1.2],
  [80, 6, 1.1],
  [74, -20, 1.15],
  [-66, 44, 1.2],
  [-20, 46, 1.1],
  [28, 45, 1.2],
  [70, 46, 1.1],
];

export class Site {
  readonly group = new THREE.Group();
  readonly sunbeds: Kit["sunbeds"];
  readonly slides: Kit["slides"];
  private readonly meshes: THREE.Mesh[];
  private readonly glow: THREE.MeshStandardMaterial | undefined;
  private readonly wet: THREE.MeshStandardMaterial[];
  private readonly dry: number[];

  constructor(ground: Ground, water: Water) {
    const kit = new Kit();
    outside(kit);
    hotel(kit);
    park(kit);
    this.sunbeds = kit.sunbeds;
    this.slides = kit.slides;
    this.meshes = kit.build(ground);
    this.glow = this.meshes.find((m) => m.name === "glow")?.material as THREE.MeshStandardMaterial;
    this.wet = this.meshes
      .filter((m) => m.name === "deck" || m.name === "paving")
      .map((m) => m.material as THREE.MeshStandardMaterial);
    this.dry = this.wet.map((m) => m.roughness);

    const palms = new THREE.InstancedMesh(
      palmGeometry(),
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.75,
        side: THREE.DoubleSide,
      }),
      PALMS.length,
    );
    const o = new THREE.Object3D();
    PALMS.forEach(([x, z, s], i) => {
      o.position.set(x, 0, z);
      o.rotation.set(0, i * 2.4, 0);
      o.scale.setScalar(s);
      o.updateMatrix();
      palms.setMatrixAt(i, o.matrix);
    });
    palms.castShadow = palms.receiveShadow = true;
    this.meshes.push(palms);

    this.pools(water);
    this.group.add(...this.meshes);
    for (const m of this.meshes) {
      m.matrixAutoUpdate = false;
      m.updateMatrix();
    }
  }

  private pools(water: Water) {
    const tones = {
      "grand-bassin": ["#3aa9cd", "#075a86"],
      toboggans: ["#3fb0cd", "#0a668c"],
      "bassin-enfants": ["#5cc9da", "#1c8fae"],
      riviere: ["#45b7cb", "#0d7394"],
    } as const;
    for (const id of POOL_IDS) {
      const depth = POOL_DEPTH[id];
      const basin = water.basin(depth, tones[id][0], tones[id][1]);
      const surface = water.surface({
        color: tones[id][1],
        clear: id === "bassin-enfants" ? 0.42 : 0.5,
        scale: 0.1,
        chop: id === "riviere" ? 0.6 : 0.42,
      });
      const shape =
        id === "riviere"
          ? ellipse(new THREE.Shape(), RIVER.rx, RIVER.rz)
          : rectShape(ZONES[id].pool!.rect);
      if (id === "riviere") shape.holes.push(ellipse(new THREE.Path(), RIVER.ix, RIVER.iz));
      const flat = (y: number) => {
        const g = new THREE.ShapeGeometry(shape, 64);
        g.rotateX(-Math.PI / 2);
        g.translate(0, y, 0);
        return g;
      };
      const sides = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: false,
        curveSegments: 64,
      });
      sides.rotateX(-Math.PI / 2);
      sides.translate(0, -depth, 0);
      const bottom = new THREE.Mesh(flat(-depth + 0.01), basin);
      // Only the walls of the block are needed: its lid would hide the pool.
      const wall = sides.groups.find((g) => g.materialIndex === 1);
      if (wall) sides.setDrawRange(wall.start, wall.count);
      const top = new THREE.Mesh(flat(WATER), surface);
      top.receiveShadow = true;
      top.renderOrder = 2;
      this.meshes.push(bottom, new THREE.Mesh(sides, basin), top);
    }
    const sea = new THREE.PlaneGeometry(420, 190, 1, 1);
    sea.rotateX(-Math.PI / 2);
    sea.translate(0, -0.62, -128);
    this.meshes.push(
      new THREE.Mesh(
        sea,
        water.surface({ color: "#0e5f7d", clear: 1, scale: 0.028, chop: 0.5, sea: true }),
      ),
    );
  }

  /** Lamps and windows at night, wet ground in the rain. */
  mood(night: number, rain: number) {
    if (this.glow) this.glow.emissiveIntensity = night * 2.2;
    this.wet.forEach((m, i) => {
      m.roughness = THREE.MathUtils.lerp(this.dry[i]!, 0.22, rain);
      m.color.setScalar(1 - rain * 0.35);
    });
  }

  dispose() {
    this.group.removeFromParent();
    for (const m of this.meshes) {
      m.geometry.dispose();
      const material = m.material as THREE.MeshStandardMaterial;
      material.map?.dispose();
      material.normalMap?.dispose();
      material.dispose();
      if (m instanceof THREE.InstancedMesh) m.dispose();
    }
  }
}
