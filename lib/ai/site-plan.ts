/**
 * The simulated site, in metres: hotel on the west side, water park on the east side, one promenade
 * (z = 0) between the north and south rows, the sea to the north. x grows east, z grows south.
 */
export type Vec = { x: number; z: number };
export type Rect = { x0: number; x1: number; z0: number; z1: number };
export type Side = "hotel" | "parc";

export type ZoneId =
  | "chambres"
  | "restaurant"
  | "cuisine"
  | "reception"
  | "spa"
  | "buanderie"
  | "accueil-parc"
  | "grand-bassin"
  | "toboggans"
  | "bassin-enfants"
  | "riviere"
  | "technique";

export type PoolId = "grand-bassin" | "toboggans" | "bassin-enfants" | "riviere";

export type Zone = {
  id: ZoneId;
  name: string;
  /** With its article, for sentences: "est entré dans …". */
  inName: string;
  /** "au bassin enfants", "à la rivière": for "envoyer … ". */
  toName: string;
  side: Side;
  rect: Rect;
  door: Vec;
  /** z of the walking line just inside the door: paths turn there, never through the water. */
  lane: number;
  /** Reached through another zone (the kitchen, through the restaurant). */
  via?: ZoneId;
  spots: Vec[];
  camera: string;
  pool?: { rect: Rect; ratio: number };
  restricted?: boolean;
};

export const PROMENADE = { z0: -3, z1: 3, x0: -60, x1: 60 };

const LIST: Zone[] = [
  {
    id: "chambres",
    name: "Couloir des chambres",
    inName: "le couloir des chambres",
    toName: "au couloir des chambres",
    side: "hotel",
    rect: { x0: -58, x1: -34, z0: -27, z1: -4 },
    door: { x: -46, z: -4 },
    lane: -6,
    spots: [
      { x: -46, z: -9 },
      { x: -46, z: -14 },
      { x: -46, z: -19 },
      { x: -46, z: -24 },
    ],
    camera: "Caméra 01",
  },
  {
    id: "restaurant",
    name: "Restaurant",
    inName: "le restaurant",
    toName: "au restaurant",
    side: "hotel",
    rect: { x0: -31, x1: -17, z0: -17, z1: -4 },
    door: { x: -24, z: -4 },
    lane: -5.5,
    spots: [
      { x: -28, z: -8 },
      { x: -20, z: -8 },
      { x: -28, z: -14 },
      { x: -20, z: -14 },
    ],
    camera: "Caméra 02",
  },
  {
    id: "cuisine",
    name: "Cuisine",
    inName: "la cuisine",
    toName: "à la cuisine",
    side: "hotel",
    rect: { x0: -31, x1: -17, z0: -27, z1: -17.5 },
    door: { x: -24, z: -17.2 },
    lane: -19,
    via: "restaurant",
    spots: [
      { x: -28, z: -21 },
      { x: -20, z: -21 },
      { x: -24, z: -24 },
    ],
    camera: "Caméra 03",
  },
  {
    id: "reception",
    name: "Réception",
    inName: "la réception",
    toName: "à la réception",
    side: "hotel",
    rect: { x0: -58, x1: -44, z0: 4, z1: 18 },
    door: { x: -51, z: 4 },
    lane: 5.5,
    spots: [
      { x: -54, z: 12 },
      { x: -48, z: 12 },
      { x: -51, z: 8 },
    ],
    camera: "Caméra 04",
  },
  {
    id: "spa",
    name: "Accueil du spa",
    inName: "l’accueil du spa",
    toName: "à l’accueil du spa",
    side: "hotel",
    rect: { x0: -41, x1: -29, z0: 4, z1: 18 },
    door: { x: -35, z: 4 },
    lane: 5.5,
    spots: [
      { x: -38, z: 8 },
      { x: -32, z: 8 },
      { x: -35, z: 12 },
    ],
    camera: "Caméra 05",
  },
  {
    id: "buanderie",
    name: "Buanderie",
    inName: "la buanderie",
    toName: "à la buanderie",
    side: "hotel",
    rect: { x0: -26, x1: -15, z0: 4, z1: 18 },
    door: { x: -20.5, z: 4 },
    lane: 5.5,
    spots: [
      { x: -23, z: 10 },
      { x: -18, z: 10 },
      { x: -20.5, z: 14 },
    ],
    camera: "Caméra 06",
  },
  {
    id: "accueil-parc",
    name: "Entrée du parc",
    inName: "l’entrée du parc",
    toName: "à l’entrée du parc",
    side: "parc",
    rect: { x0: -10, x1: 0, z0: 4, z1: 14 },
    door: { x: -5, z: 4 },
    lane: 5.5,
    spots: [
      { x: -7.5, z: 9 },
      { x: -2.5, z: 9 },
      { x: -5, z: 11.5 },
    ],
    camera: "Caméra 07",
  },
  {
    id: "grand-bassin",
    name: "Grand bassin",
    inName: "le grand bassin",
    toName: "au grand bassin",
    side: "parc",
    rect: { x0: -9, x1: 19, z0: -28, z1: -4 },
    door: { x: 5, z: -4 },
    lane: -6,
    spots: [
      { x: -7, z: -16 },
      { x: 17, z: -16 },
      { x: 0, z: -6.5 },
      { x: 10, z: -6.5 },
    ],
    camera: "Caméra 08",
    pool: { rect: { x0: -5, x1: 15, z0: -25, z1: -9 }, ratio: 40 },
  },
  {
    id: "toboggans",
    name: "Toboggans",
    inName: "les toboggans",
    toName: "aux toboggans",
    side: "parc",
    rect: { x0: 24, x1: 56, z0: -28, z1: -4 },
    door: { x: 39, z: -4 },
    lane: -6,
    spots: [
      { x: 27, z: -6.5 },
      { x: 42, z: -6.5 },
      { x: 25.5, z: -15 },
    ],
    camera: "Caméra 09",
    pool: { rect: { x0: 28, x1: 40, z0: -20, z1: -10 }, ratio: 30 },
  },
  {
    id: "bassin-enfants",
    name: "Bassin enfants",
    inName: "le bassin enfants",
    toName: "au bassin enfants",
    side: "parc",
    rect: { x0: 4, x1: 20, z0: 4, z1: 20 },
    door: { x: 12, z: 4 },
    lane: 5.5,
    spots: [
      { x: 5.5, z: 12 },
      { x: 18.5, z: 12 },
      { x: 9, z: 6.2 },
      { x: 15, z: 6.2 },
    ],
    camera: "Caméra 10",
    pool: { rect: { x0: 7, x1: 17, z0: 8, z1: 18 }, ratio: 25 },
  },
  {
    id: "riviere",
    name: "Piscine à courant",
    inName: "la piscine à courant",
    toName: "à la piscine à courant",
    side: "parc",
    rect: { x0: 24, x1: 46, z0: 4, z1: 24 },
    door: { x: 35, z: 4 },
    lane: 5.3,
    spots: [
      { x: 25.2, z: 14 },
      { x: 44.8, z: 14 },
      { x: 30, z: 5.6 },
      { x: 40, z: 5.6 },
    ],
    camera: "Caméra 11",
    pool: { rect: { x0: 26.5, x1: 43.5, z0: 7, z1: 22 }, ratio: 40 },
  },
  {
    id: "technique",
    name: "Local technique",
    inName: "le local technique",
    toName: "au local technique",
    side: "parc",
    rect: { x0: 50, x1: 59, z0: 4, z1: 15 },
    door: { x: 54.5, z: 4 },
    lane: 5.5,
    spots: [
      { x: 52, z: 7.5 },
      { x: 57, z: 7.5 },
      { x: 54.5, z: 7 },
    ],
    camera: "Caméra 12",
    restricted: true,
  },
];

export const ZONES = Object.fromEntries(LIST.map((z) => [z.id, z])) as Record<ZoneId, Zone>;
export const ZONE_LIST: readonly Zone[] = LIST;
export const POOL_IDS: readonly PoolId[] = [
  "grand-bassin",
  "toboggans",
  "bassin-enfants",
  "riviere",
];

export function zoneAt(p: Vec): ZoneId | null {
  for (const z of LIST) {
    const r = z.rect;
    if (p.x >= r.x0 && p.x <= r.x1 && p.z >= r.z0 && p.z <= r.z1) return z.id;
  }
  return null;
}

/** From inside a zone to the promenade. */
function wayOut(zone: Zone): Vec[] {
  const own = [{ x: zone.door.x, z: zone.lane }, zone.door];
  return zone.via ? [...own, ...wayOut(ZONES[zone.via])] : [...own, { x: zone.door.x, z: 0 }];
}

/** The two passages between the hotel's south buildings, and the lawn where everyone gathers. */
const PASSAGES = [-42.5, -27.5];
export const ASSEMBLY = { x0: -56, x1: -17, z0: 21.5, z1: 26 };
const passage = (x: number) =>
  PASSAGES.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));

/** From inside a zone to a place on the lawn, by the main doors. */
export function evacuationRoute(from: Vec, spot: Vec): Vec[] {
  const here = zoneAt(from);
  const start = here
    ? [{ x: from.x, z: ZONES[here].lane }, ...wayOut(ZONES[here])]
    : [{ x: from.x, z: 0 }];
  const gap = passage(start.at(-1)!.x);
  return [...start, { x: gap, z: 0 }, { x: gap, z: 20 }, spot];
}

/** Waypoints from a position to a spot of a zone, using doors, lanes and the promenade only. */
export function route(from: Vec, to: ZoneId, target: Vec): Vec[] {
  const here = zoneAt(from);
  const dest = ZONES[to];
  const enter = [{ x: target.x, z: dest.lane }, target];
  if (here === to) return [{ x: from.x, z: dest.lane }, ...enter];
  if (!here && from.z > ASSEMBLY.z0 - 2 && from.x < ASSEMBLY.x1 + 2) {
    const gap = passage(from.x);
    return [{ x: gap, z: 20 }, { x: gap, z: 0 }, ...wayOut(dest).reverse(), ...enter];
  }
  if (!here) return [{ x: from.x, z: 0 }, ...wayOut(dest).reverse(), ...enter];
  const start = ZONES[here];
  const leave = { x: from.x, z: start.lane };
  if (start.via === to) return [leave, { x: start.door.x, z: start.lane }, start.door, ...enter];
  if (dest.via === here) {
    return [
      leave,
      { x: dest.door.x, z: start.lane },
      dest.door,
      { x: dest.door.x, z: dest.lane },
      ...enter,
    ];
  }
  return [leave, ...wayOut(start), ...wayOut(dest).reverse(), ...enter];
}

export function pathLength(from: Vec, points: readonly Vec[]): number {
  let total = 0;
  let prev = from;
  for (const p of points) {
    total += Math.hypot(p.x - prev.x, p.z - prev.z);
    prev = p;
  }
  return total;
}
