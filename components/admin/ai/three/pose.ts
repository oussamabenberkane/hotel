import * as THREE from "three";

/**
 * Body language. A pose is a small vector: where the hips are, how the trunk and the head bend, and
 * the direction every limb points to. Directions read "outwards, up, forwards" and are mirrored on
 * the right side, so poses stay easy to write and two poses always blend into a natural one.
 */
export type Dir = readonly [number, number, number];
export type Pose = Float32Array;

type Parts = {
  /** Hips, in metres for a person of 1.75 m; the height is above the floor. */
  at?: Dir;
  /** Lean forwards, turn, tilt to the side, in radians. */
  root?: Dir;
  spine?: Dir;
  head?: Dir;
  armL?: Dir;
  foreL?: Dir;
  armR?: Dir;
  foreR?: Dir;
  legL?: Dir;
  shinL?: Dir;
  legR?: Dir;
  shinR?: Dir;
  /** Toes down (positive) or up, left then right. */
  feet?: readonly [number, number];
  /** 1: the lowest foot rests on the floor; 0: `at` gives the exact height. */
  ground?: number;
};
type Both = Parts & { arms?: Dir; fores?: Dir; legs?: Dir; shins?: Dir };

const OFFSET = {
  at: 0,
  root: 3,
  spine: 6,
  head: 9,
  armL: 12,
  foreL: 15,
  armR: 18,
  foreR: 21,
  legL: 24,
  shinL: 27,
  legR: 30,
  shinR: 33,
  feet: 36,
} as const;
const GROUND = 38;
export const POSE_SIZE = 39;

const STAND: Required<Parts> = {
  at: [0, 0.93, 0],
  root: [0, 0, 0],
  spine: [0, 0, 0],
  head: [0, 0, 0],
  armL: [0.16, -1, 0.02],
  foreL: [0.08, -1, 0.22],
  armR: [0.16, -1, 0.02],
  foreR: [0.08, -1, 0.22],
  legL: [0.05, -1, 0.01],
  shinL: [0.02, -1, -0.02],
  legR: [0.05, -1, 0.01],
  shinR: [0.02, -1, -0.02],
  feet: [0, 0],
  ground: 1,
};

export function pose({ arms, fores, legs, shins, ...rest }: Both = {}, base?: Pose): Pose {
  const out = base ? Float32Array.from(base) : new Float32Array(POSE_SIZE);
  const parts: Parts = {
    ...(base ? {} : STAND),
    ...(arms && { armL: arms, armR: arms }),
    ...(fores && { foreL: fores, foreR: fores }),
    ...(legs && { legL: legs, legR: legs }),
    ...(shins && { shinL: shins, shinR: shins }),
    ...rest,
  };
  for (const key of Object.keys(OFFSET) as (keyof typeof OFFSET)[]) {
    const value = parts[key];
    if (value) out.set(value, OFFSET[key]);
  }
  if (parts.ground !== undefined) out[GROUND] = parts.ground;
  return out;
}

export function blend(out: Pose, to: Pose, k: number) {
  for (let i = 0; i < POSE_SIZE; i++) out[i] = out[i]! + (to[i]! - out[i]!) * k;
}
export const mix = (a: Pose, b: Pose, k: number): Pose => {
  const out = Float32Array.from(a);
  blend(out, b, THREE.MathUtils.clamp(k, 0, 1));
  return out;
};

// --- skeleton ---------------------------------------------------------------------

export const JOINT = {
  hips: 0,
  spine: 1,
  spine1: 2,
  chest: 3,
  neck: 4,
  head: 5,
  shoulderL: 6,
  armL: 7,
  foreL: 8,
  handL: 9,
  shoulderR: 10,
  armR: 11,
  foreR: 12,
  handR: 13,
  legL: 14,
  shinL: 15,
  footL: 16,
  toeL: 17,
  legR: 18,
  shinR: 19,
  footR: 20,
  toeR: 21,
} as const;
export const JOINT_COUNT = 22;
const PARENT = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20];

/** The lines drawn over a person by the camera's analysis. */
export const BONES: readonly (readonly [number, number])[] = [
  [5, 4],
  [4, 7],
  [7, 8],
  [8, 9],
  [4, 11],
  [11, 12],
  [12, 13],
  [4, 0],
  [0, 14],
  [14, 15],
  [15, 16],
  [0, 18],
  [18, 19],
  [19, 20],
];

const e = new THREE.Euler(0, 0, 0, "YXZ");
const qa = new THREE.Quaternion();
const qb = new THREE.Quaternion();
const va = new THREE.Vector3();
const vb = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);

/** Turns poses into joint positions for one body. The rest pose has no rotation at all. */
export class Rig {
  readonly rotation = Array.from({ length: JOINT_COUNT }, () => new THREE.Quaternion());
  readonly position = Array.from({ length: JOINT_COUNT }, () => new THREE.Vector3());
  private readonly offset: THREE.Vector3[];
  private readonly size: number;

  constructor(
    readonly rest: readonly THREE.Vector3[],
    height: number,
  ) {
    this.size = height / 1.75;
    this.offset = rest.map((p, i) => (i === 0 ? p.clone() : p.clone().sub(rest[PARENT[i]!]!)));
  }

  solve(p: Pose) {
    const { rotation: q } = this;
    q[0]!.setFromEuler(e.set(p[3]!, p[4]!, p[5]!));
    for (let i = 1; i <= 3; i++) {
      qa.setFromEuler(e.set(p[6]! / 3, p[7]! / 3, p[8]! / 3));
      q[i]!.copy(q[i - 1]!).multiply(qa);
    }
    for (let i = 4; i <= 5; i++) {
      qa.setFromEuler(e.set(p[9]! / 2, p[10]! / 2, p[11]! / 2));
      q[i]!.copy(q[i - 1]!).multiply(qa);
    }
    this.limb(JOINT.armL, 1, p, 12, q[3]!, JOINT.shoulderL);
    this.limb(JOINT.armR, -1, p, 18, q[3]!, JOINT.shoulderR);
    this.limb(JOINT.legL, 1, p, 24, q[0]!);
    this.limb(JOINT.legR, -1, p, 30, q[0]!);
    for (const [foot, k] of [
      [JOINT.footL, 36],
      [JOINT.footR, 37],
    ] as const) {
      qa.setFromEuler(e.set(p[k]!, 0, 0));
      q[foot]!.copy(q[foot - 1]!).multiply(qa);
      q[foot + 1]!.copy(q[foot]!);
    }

    this.position[0]!.set(p[0]!, p[1]!, p[2]!).multiplyScalar(this.size);
    for (let i = 1; i < JOINT_COUNT; i++) {
      const parent = PARENT[i]!;
      this.position[i]!.copy(this.offset[i]!)
        .applyQuaternion(q[parent]!)
        .add(this.position[parent]!);
    }
    const ground = p[GROUND]!;
    if (ground > 0.01) {
      let low = Infinity;
      for (const i of [16, 17, 20, 21]) low = Math.min(low, this.position[i]!.y - this.rest[i]!.y);
      for (const at of this.position) at.y -= low * ground;
    }
  }

  /** Upper part then lower part, each turned by the shortest way, so elbows and knees never twist. */
  private limb(
    upper: number,
    side: 1 | -1,
    p: Pose,
    k: number,
    trunk: THREE.Quaternion,
    shoulder?: number,
  ) {
    const { rotation: q } = this;
    if (shoulder !== undefined) {
      // A raised arm lifts the shoulder with it.
      const lift = Math.max(0, p[k + 1]! / Math.hypot(p[k]!, p[k + 1]!, p[k + 2]!)) * 0.45;
      qa.setFromEuler(e.set(0, 0, lift * side));
      q[shoulder]!.copy(trunk).multiply(qa);
    }
    va.copy(this.offset[upper + 1]!).normalize();
    vb.set(p[k]! * side, p[k + 1]!, p[k + 2]!).normalize();
    qa.setFromUnitVectors(va, vb);
    va.copy(this.offset[upper + 2]!)
      .normalize()
      .applyQuaternion(qa);
    vb.set(p[k + 3]! * side, p[k + 4]!, p[k + 5]!).normalize();
    qb.setFromUnitVectors(va, vb).multiply(qa);
    q[upper]!.copy(trunk).multiply(qa);
    q[upper + 1]!.copy(trunk).multiply(qb);
    q[upper + 2]!.copy(q[upper + 1]!);
  }

  /** The transform that carries a vertex from the rest pose to the current one. */
  matrix(i: number, out: THREE.Matrix4): THREE.Matrix4 {
    va.copy(this.rest[i]!).negate().applyQuaternion(this.rotation[i]!).add(this.position[i]!);
    return out.compose(va, this.rotation[i]!, ONE);
  }
}

// --- building blocks ----------------------------------------------------------------

const TAU = Math.PI * 2;
const { sin, cos, max, min, abs, PI } = Math;

/** A leg swung forwards by `a`, with the knee bent by `flex`. */
const leg = (a: number, flex: number, out = 0.05): [Dir, Dir] => [
  [out, -cos(a), sin(a)],
  [out * 0.4, -cos(a - flex), sin(a - flex)],
];
const arm = (a: number, flex: number, out = 0.16): [Dir, Dir] => [
  [out, -cos(a), sin(a)],
  [out * 0.4, -cos(a + flex), sin(a + flex)],
];

/** Every clip loops over a phase from 0 to 1. */
export type ClipName = keyof typeof CLIPS;

function gait(p: number, stride: number, lift: number, swing: number, elbow: number, lean: number) {
  const side = (o: number) => {
    const a = sin((p + o) * TAU) * stride;
    const flex = 0.12 + lift * max(0, cos((p + o) * TAU)) + lift * 0.16;
    return leg(a, flex);
  };
  const [legL, shinL] = side(0);
  const [legR, shinR] = side(0.5);
  const [armL, foreL] = arm(-sin(p * TAU) * swing, elbow);
  const [armR, foreR] = arm(sin(p * TAU) * swing, elbow);
  return pose({
    legL,
    shinL,
    legR,
    shinR,
    armL,
    foreL,
    armR,
    foreR,
    root: [lean, sin(p * TAU) * 0.08, 0],
    spine: [lean * 0.4, -sin(p * TAU) * 0.16, 0],
    head: [-lean * 0.8, 0, 0],
    feet: [-sin(p * TAU) * 0.2, sin(p * TAU) * 0.2],
  });
}

export const CLIPS = {
  stand: (p: number) =>
    pose({
      root: [0, sin(p * TAU) * 0.05, 0.02 * sin(p * TAU)],
      spine: [0.02 + 0.015 * sin(p * TAU * 2), 0, 0],
      head: [0.05, 0.35 * sin(p * TAU), 0],
      legL: [0.09, -1, 0.04],
    }),
  /** Arms crossed or a hand on the hip: people waiting. */
  wait: (p: number) =>
    pose({
      arms: [0.3, -1, 0.25],
      fores: [-0.75, 0.05, 0.6],
      legL: [0.14, -1, 0.1],
      spine: [0.05, 0.05 * sin(p * TAU), 0],
      head: [0.12, 0.5 * sin(p * TAU), 0],
    }),
  talk: (p: number) =>
    pose({
      armL: [0.25, -1, 0.35],
      foreL: [0.1, 0.25 + 0.3 * sin(p * TAU * 2), 1],
      armR: [0.2, -1, 0.1],
      foreR: [0.15, -0.35 + 0.25 * cos(p * TAU), 0.9],
      head: [0.03 + 0.08 * sin(p * TAU * 2), 0.18 * sin(p * TAU), 0],
      root: [0, 0.08 * sin(p * TAU), 0],
    }),
  walk: (p: number) => gait(p, 0.46, 0.75, 0.42, 0.28, 0.05),
  run: (p: number) => gait(p, 0.85, 1.55, 0.95, 1.5, 0.26),
  /** Leaving in a hurry, a sleeve over the mouth. */
  flee: (p: number) =>
    pose(
      {
        armL: [0.35, -0.75, 0.6],
        foreL: [-0.55, 0.85, 0.35],
        spine: [0.24, 0, 0],
        head: [0.25, 0, 0],
      },
      gait(p, 0.62, 1.05, 0.5, 0.8, 0.14),
    ),
  /** Standing in the water, hands sculling at the surface. */
  wade: (p: number) =>
    pose({
      arms: [0.42, -0.85, 0.42 + 0.12 * sin(p * TAU)],
      fores: [0.35 * cos(p * TAU), -0.12, 1],
      spine: [0.06, 0.12 * sin(p * TAU), 0],
      head: [-0.05, 0.45 * sin(p * TAU), 0],
      legL: [0.2, -1, 0.15],
      legR: [0.2, -1, -0.1],
    }),
  /** Playing: throws water with both hands. */
  splash: (p: number) => {
    const s = 0.5 + 0.5 * sin(p * TAU);
    return pose({
      arms: [0.45, -0.75 + s * 1.05, 0.75],
      fores: [0.2, -0.55 + s * 1.1, 0.8],
      spine: [0.24 - s * 0.3, 0.1 * sin(p * TAU), 0],
      head: [-0.1, 0, 0],
      legs: [0.16, -1, 0.1],
    });
  },
  breast: (p: number) => {
    const pull = 0.5 - 0.5 * cos(p * TAU);
    const kick = 0.5 - 0.5 * cos((p + 0.35) * TAU);
    return pose({
      at: [0, -0.16, 0],
      root: [1.35 - pull * 0.22, 0, 0],
      spine: [-0.12, 0, 0],
      head: [-1.05, 0, 0],
      arms: [0.12 + pull * 1.0, 1 - pull * 0.75, -0.1 + pull * 0.3],
      fores: [0.08 + pull * 0.25 - pull * pull * 0.5, 1, pull * 0.6],
      legs: [0.08 + kick * 0.5, -1, kick * 0.75],
      shins: [0.06 + kick * 0.35, -1, -kick * 1.1],
      feet: [0.7, 0.7],
      ground: 0,
    });
  },
  /** Relaxed on the back, carried by the current. */
  float: (p: number) =>
    pose({
      at: [0, -0.1, 0],
      root: [-1.42, 0, 0.04 * sin(p * TAU)],
      arms: [1, 0.15 + 0.12 * sin(p * TAU), 0.1],
      fores: [1, 0.3, 0.12],
      legL: [0.14, -1, 0.08 + 0.06 * sin(p * TAU)],
      legR: [0.14, -1, 0.08 - 0.06 * sin(p * TAU)],
      feet: [0.5, 0.5],
      ground: 0,
    }),
  /** Lying on a sunbed with the back raised. */
  sunbathe: (p: number) =>
    pose({
      at: [0, 0.5, 0],
      root: [-1.05, 0, 0],
      spine: [0.06 + 0.02 * sin(p * TAU), 0, 0],
      head: [0.25, 0.2, 0],
      armL: [0.25, -1, 0.1],
      foreL: [0.1, -1, 0.35],
      armR: [0.75, 0.6, 0.1],
      foreR: [-0.7, 0.7, -0.1],
      legL: [0.08, -0.86, 0.5],
      shinL: [0.03, -0.88, 0.48],
      legR: [0.1, -0.5, 0.86],
      shinR: [0.05, -0.82, -0.5],
      feet: [0.5, 0.4],
      ground: 0,
    }),
  sit: (p: number) =>
    pose({
      at: [0, 0.5, 0],
      root: [-0.06, 0, 0],
      spine: [0.12, 0.1 * sin(p * TAU), 0],
      head: [0.05, 0.4 * sin(p * TAU), 0],
      arms: [0.25, -1, 0.4],
      fores: [-0.15, -0.25, 1],
      legs: [0.16, -0.05, 1],
      shins: [0.05, -1, -0.05],
      ground: 0,
    }),
} satisfies Record<string, (p: number) => Pose>;

/** One-off body language, driven by seconds instead of a loop. */
export const ACTS = {
  /**
   * How a child really drowns: upright, head thrown back, arms pressing on the water at the sides,
   * no progress, slipping under between two gasps.
   */
  drowning: (t: number) => {
    const s = sin(t * 7.3);
    const c = sin(t * 6.1 + 1.3);
    return pose({
      at: [0, 0, 0],
      root: [-0.18 + 0.08 * sin(t * 2.1), 0.25 * sin(t * 1.3), 0.14 * sin(t * 2.9)],
      spine: [-0.15, 0.15 * c, 0.1 * s],
      head: [-0.85 + 0.12 * c, 0.2 * s, 0],
      armL: [1, 0.35 + 0.45 * s, 0.35],
      foreL: [0.55, 0.75 + 0.7 * s, 0.35],
      armR: [1, 0.35 - 0.45 * c, 0.3],
      foreR: [0.55, 0.75 - 0.7 * c, 0.4],
      legL: [0.14, -1, 0.25 + 0.3 * c],
      shinL: [0.05, -1, -0.45],
      legR: [0.14, -1, 0.2 - 0.3 * s],
      shinR: [0.05, -1, -0.5],
      feet: [0.6, 0.6],
      ground: 0,
    });
  },
  /** Face down, limbs hanging, moved by the water only. */
  lifeless: (t: number) =>
    pose({
      at: [0, 0, 0],
      root: [1.5, 0, 0.05 * sin(t * 0.7)],
      spine: [0.14, 0, 0],
      head: [0.28, 0.1, 0],
      armL: [0.95, 0.42, 0.42 + 0.04 * sin(t * 0.8)],
      foreL: [0.45, 0.6, 0.65],
      armR: [1, 0.1, 0.45 + 0.04 * sin(t * 0.7 + 1)],
      foreR: [0.7, 0.3, 0.7],
      legL: [0.2, -1, 0.3 + 0.03 * sin(t * 0.6)],
      shinL: [0.12, -1, 0.12],
      legR: [0.24, -1, 0.42],
      shinR: [0.1, -1, 0.2],
      feet: [0.8, 0.8],
      ground: 0,
    }),
  /** Held on the back by a rescuer. */
  towed: (t: number) =>
    pose({
      at: [0, 0, 0],
      root: [-1.38, 0, 0.03 * sin(t)],
      head: [-0.15, 0, 0],
      arms: [0.65, -0.8, 0.1],
      fores: [0.5, -0.85, 0.15],
      legs: [0.12, -1, 0.12],
      shins: [0.06, -1, -0.12],
      feet: [0.6, 0.6],
      ground: 0,
    }),
  /** Walking backwards in the water, arms under someone's shoulders. */
  tow: (t: number) =>
    pose({
      spine: [0.22, 0, 0],
      head: [0.3, 0.1 * sin(t), 0],
      arms: [0.22, -0.55, 0.9],
      fores: [0.02, -0.12, 1],
      legL: [0.12, -1, 0.25 * sin(t * 2.4)],
      legR: [0.12, -1, -0.25 * sin(t * 2.4)],
    }),
  /** Sitting down after a rescue, knees up, breathing hard. */
  recover: (t: number) =>
    pose({
      at: [0, 0.13, 0],
      root: [-0.05, 0, 0],
      spine: [0.5 + 0.05 * sin(t * 2.6), 0, 0],
      head: [0.3 + 0.06 * sin(t * 2.6), 0, 0],
      arms: [0.05, -0.45, 1],
      fores: [-0.75, -0.25, 0.55],
      legs: [0.1, 0.72, 0.85],
      shins: [0.02, -0.92, 0.42],
      ground: 0,
    }),
  /** On the back after a fall, one knee up. */
  down: (t: number) =>
    pose({
      at: [0, 0.12, 0],
      root: [-1.55, 0, 0.12],
      spine: [0.02 * sin(t * 1.6), 0.12, 0.08],
      head: [-0.05, 0.75, 0],
      armL: [1, 0.35, -0.22],
      foreL: [0.55, 1, -0.05],
      armR: [0.55, -0.8, -0.12],
      foreR: [-0.55, -0.5, 0.55],
      legL: [0.14, -1, 0.02],
      shinL: [0.05, -1, -0.05],
      legR: [0.32, -0.75, 0.62],
      shinR: [0.18, -0.7, -0.68],
      feet: [0.5, 0.2],
      ground: 0,
    }),
  /** The slip itself: feet shoot forwards, arms fly up. */
  slip: () =>
    pose({
      at: [0, 0.72, 0],
      root: [-0.85, 0, 0.2],
      spine: [0.2, 0, 0],
      head: [0.35, 0, 0],
      armL: [1, 0.5, 0.2],
      foreL: [0.6, 1, 0.3],
      armR: [1, 0.1, -0.4],
      foreR: [0.7, 0.4, -0.5],
      legL: [0.1, -0.4, 1],
      shinL: [0.05, -0.1, 1],
      legR: [0.2, -0.8, 0.6],
      shinR: [0.1, -1, 0.1],
      ground: 0,
    }),
  /** Getting back up to a sitting position, with help. */
  sitUp: (t: number) =>
    pose({
      at: [0, 0.13, 0],
      root: [-0.35, 0, 0.05],
      spine: [0.45, 0.08 * sin(t), 0],
      head: [0.35, 0.15, 0],
      armL: [0.45, -0.85, -0.45],
      foreL: [0.2, -1, -0.2],
      armR: [0.25, -0.1, 0.8],
      foreR: [-0.6, 0.85, 0.05],
      legL: [0.12, 0.3, 1],
      shinL: [0.02, -0.12, 1],
      legR: [0.2, 0.8, 0.8],
      shinR: [0.05, -0.8, 0.55],
      ground: 0,
    }),
  /** Collapsed on a sunbed: head fallen aside, an arm hanging to the ground. */
  slumped: (t: number) =>
    pose({
      at: [0.06, 0.5, 0],
      root: [-1.1, 0.05, 0.08],
      spine: [0.05 + 0.012 * sin(t * 1.4), 0.08, 0.16],
      head: [0.35, 0.55, 0.65],
      armL: [0.85, -0.3, -0.75],
      foreL: [0.25, -0.35, -1],
      armR: [0.2, -0.9, 0.25],
      foreR: [-0.5, -0.8, 0.3],
      legL: [0.3, -0.9, 0.4],
      shinL: [0.45, -0.9, -0.2],
      legR: [0.04, -0.9, 0.44],
      shinR: [0.02, -0.9, 0.42],
      feet: [0.7, 0.6],
      ground: 0,
    }),
  /** On both knees, hands on the person lying in front. */
  firstAid: (t: number) =>
    pose({
      at: [0, 0.5, 0],
      root: [0.3, 0, 0],
      spine: [0.5, 0.05 * sin(t * 1.1), 0],
      head: [0.4, 0.12 * sin(t * 0.9), 0],
      arms: [0.1, -0.8, 0.75 + 0.05 * sin(t * 1.7)],
      fores: [-0.12, -0.9, 0.65],
      legs: [0.18, -1, 0.42],
      shins: [0.06, -0.12, -1],
      feet: [1.1, 1.1],
      ground: 0,
    }),
  /** Crouching at a child's height, a hand on the shoulder. */
  crouch: (t: number) =>
    pose({
      at: [0, 0.42, 0],
      root: [0.12, 0, 0],
      spine: [0.2, 0, 0],
      head: [-0.05 + 0.05 * sin(t * 1.4), 0, 0],
      armL: [0.12, -0.25, 1],
      foreL: [-0.1, 0.12, 1],
      armR: [0.2, -0.8, 0.7],
      foreR: [0, -0.2, 1],
      legL: [0.25, 0.15, 1],
      shinL: [0.05, -1, -0.15],
      legR: [0.15, -0.75, 0.6],
      shinR: [0.04, -0.25, -1],
      feet: [0, 0.9],
      ground: 0,
    }),
  /** One of two people fighting; `who` shifts the rhythm so blows answer each other. */
  fight: (t: number, who: 0 | 1) => {
    const beat = (t * 0.95 + who * 0.5) % 1;
    const punch = max(0, sin(min(1, beat / 0.32) * PI));
    const hit = max(0, sin(THREE.MathUtils.clamp((beat - 0.58) / 0.34, 0, 1) * PI));
    const grab = max(0, sin(t * 0.55)) ** 3;
    return pose({
      root: [0.22 + punch * 0.22 - hit * 0.42, punch * 0.5 - hit * 0.35, hit * 0.14],
      spine: [0.12 - hit * 0.3, punch * 0.55 - hit * 0.3, 0],
      head: [-0.1 - hit * 0.4, -punch * 0.5 + hit * 0.7, 0],
      armR: [0.4 - punch * 0.3, -0.7 + punch * 0.75, 0.25 + punch * 0.9],
      foreR: [-0.15, 0.75 - punch * 0.62, 0.7 + punch * 0.4],
      armL: [0.35, -0.6 + hit * 0.5 + grab * 0.4, 0.55 + grab * 0.5],
      foreL: [-0.2, 0.8 - grab * 0.6, 0.55 + grab * 0.5],
      legL: [0.16, -0.95, 0.48 + punch * 0.12],
      shinL: [0.08, -1, -0.08],
      legR: [0.2, -0.95, -0.42 - punch * 0.1],
      shinR: [0.1, -1, -0.4],
      feet: [0, 0.35],
    });
  },
  /** Kept apart: still angry, pointing. */
  angry: (t: number) =>
    pose({
      root: [0.06, 0.1 * sin(t * 1.3), 0],
      head: [0, 0.12 * sin(t * 3), 0],
      armR: [0.12, -0.15 + 0.1 * sin(t * 3.2), 1],
      foreR: [0, 0.1 + 0.15 * sin(t * 3.2), 1],
      arms: [0.35, -1, 0],
      fores: [0.1, -0.9, 0.5],
    }),
  /** Both arms stretched to the sides: "stop, move apart". */
  separate: (t: number) =>
    pose({
      arms: [1, 0.05 + 0.05 * sin(t * 2), 0.12],
      fores: [1, 0.18, 0.1],
      legs: [0.24, -1, 0],
      head: [0, 0.75 * sin(t * 1.1), 0],
    }),
  /** Keeping people away from a danger, palms forward. */
  halt: (t: number) =>
    pose({
      arms: [0.3, -0.05, 1],
      fores: [0.12, 0.55 + 0.08 * sin(t * 2.4), 0.8],
      legL: [0.12, -1, 0.2],
      legR: [0.12, -1, -0.15],
      head: [0, 0.3 * sin(t * 0.9), 0],
    }),
  /** Startled bystander, hands to the mouth. */
  shocked: (t: number) =>
    pose({
      root: [-0.1, 0, 0],
      arms: [0.42, -0.75, 0.55],
      fores: [-0.62, 0.95, 0.2],
      head: [0.05, 0.15 * sin(t * 1.2), 0],
      legR: [0.1, -1, -0.28],
    }),
  /** Filming or calling, phone at eye level. */
  phone: (t: number) =>
    pose({
      armR: [0.2, -0.35, 0.9],
      foreR: [-0.2, 0.85, 0.5],
      head: [0.08, 0.06 * sin(t), 0],
    }),
  /** Reading a phone held low in front, head down. */
  texting: (t: number) =>
    pose({
      arms: [0.14, -0.9, 0.35],
      foreR: [-0.3, 0.32, 0.95],
      foreL: [-0.35, 0.22 + 0.04 * sin(t * 3), 0.9],
      spine: [0.1, 0, 0],
      head: [0.6, 0.05 * sin(t * 0.5), 0],
      legL: [0.13, -1, 0.1],
    }),
  /** Sitting back on a sofa, a cup in the right hand; a sip now and then. */
  coffee: (t: number) => {
    const sip = THREE.MathUtils.smoothstep(sin(t * 0.5), 0.75, 0.95);
    return pose(
      {
        root: [-0.16, 0, 0],
        armR: [0.2, -0.9, 0.45 + sip * 0.2],
        foreR: [-0.2 - sip * 0.2, 0.05 + sip * 0.95, 1 - sip * 0.55],
        head: [0.05 - sip * 0.12, (1 - sip) * 0.3 * sin(t * 0.3), 0],
      },
      CLIPS.sit(t * 0.05),
    );
  },
  /** Leaning towards a shelf, one hand on what is there. */
  inspect: (t: number) =>
    pose({
      root: [0.1, 0.08 * sin(t * 0.6), 0],
      spine: [0.22, 0, 0],
      head: [0.15, 0.25 * sin(t * 0.7), 0],
      armR: [0.12, -0.35, 1],
      foreR: [0.02, 0.05 + 0.12 * sin(t * 0.9), 1],
      legL: [0.12, -1, 0.18],
      legR: [0.12, -1, -0.12],
    }),
  /** Waves for help with one arm. */
  callHelp: (t: number) =>
    pose({
      armR: [0.3 + 0.35 * sin(t * 6), 1, 0.1],
      foreR: [0.2 + 0.6 * sin(t * 6), 1, 0.1],
      armL: [0.3, -0.7, 0.6],
      foreL: [0, 0.6, 0.8],
      head: [-0.12, 0.3 * sin(t * 1.4), 0],
    }),
  /** A lost child: looks left and right, then rubs the eyes. */
  lost: (t: number) => {
    const cry = THREE.MathUtils.smoothstep(sin(t * 0.55), 0.1, 0.5);
    return mix(
      pose({
        head: [0.05, 0.95 * sin(t * 1.15), 0],
        root: [0, 0.3 * sin(t * 1.15 - 0.6), 0],
        arms: [0.14, -1, 0.12],
        fores: [-0.25, -0.35, 0.8],
      }),
      pose({
        spine: [0.2 + 0.03 * sin(t * 9), 0, 0],
        head: [0.45, 0, 0],
        arms: [0.42, -0.6, 0.6],
        fores: [-0.6, 1, 0.12 + 0.05 * sin(t * 7)],
      }),
      cry,
    );
  },
  /** A toddler leaning over the edge to reach something in the water. */
  reach: (t: number) => {
    const s = 0.5 + 0.5 * sin(t * 1.1);
    return pose({
      root: [0.18 + s * 0.28, 0, 0.05 * sin(t * 2.2)],
      spine: [0.2 + s * 0.35, 0, 0],
      head: [0.05, 0, 0],
      armR: [0.15, -0.5 + s * 0.1, 0.9],
      foreR: [0, -0.45, 1],
      armL: [0.6, -0.5, -0.35],
      foreL: [0.4, -0.3, -0.2],
      legs: [0.12, -1, 0.16 - s * 0.2],
      shins: [0.05, -1, -0.22],
    });
  },
  /** Moving stealthily: bent, looking over the shoulder. */
  sneak: (p: number, look: number) =>
    pose(
      { spine: [0.38, 0, 0], head: [-0.2, look, 0], arms: [0.25, -0.8, 0.45], fores: [0, -0.1, 1] },
      gait(p, 0.36, 0.9, 0.2, 0.6, 0.18),
    ),
  /** Both hands turning a valve. */
  tamper: (t: number) =>
    pose({
      root: [0.12, 0, 0],
      spine: [0.28, 0.12 * sin(t * 2.2), 0],
      head: [0.15, 0, 0],
      armL: [0.1, -0.5, 0.9],
      foreL: [-0.1, 0.1 + 0.25 * sin(t * 2.2), 1],
      armR: [0.1, -0.5, 0.9],
      foreR: [-0.1, 0.1 - 0.25 * sin(t * 2.2), 1],
      legL: [0.12, -1, 0.25],
      legR: [0.12, -1, -0.15],
    }),
  /** Coughing in the smoke, waving it away. */
  cough: (t: number) => {
    const c = max(0, sin(t * 8)) * (sin(t * 1.3) > 0 ? 1 : 0.2);
    return pose({
      root: [0.14 + c * 0.1, 0, 0],
      spine: [0.3 + c * 0.25, 0, 0],
      head: [0.3 + c * 0.2, 0, 0],
      armL: [0.35, -0.7, 0.6],
      foreL: [-0.6, 0.9, 0.3],
      armR: [0.45, 0.05, 0.85],
      foreR: [0.6 * sin(t * 7), 0.6, 0.7],
      legR: [0.1, -1, -0.3],
    });
  },
  /** Carrying a box in front. */
  carry: (p: number) =>
    pose(
      {
        arms: [0.18, -0.85, 0.45],
        fores: [-0.05, 0.1, 1],
        root: [-0.06, 0, 0],
        spine: [-0.05, 0, 0],
      },
      gait(p, 0.36, 0.7, 0, 0, 0),
    ),
  /** Bending to lift something from the floor. */
  lift: (k: number) =>
    mix(
      pose({ arms: [0.18, -0.85, 0.45], fores: [-0.05, 0.1, 1] }),
      pose({
        at: [0, 0.6, 0],
        root: [0.55, 0, 0],
        spine: [0.55, 0, 0],
        head: [-0.3, 0, 0],
        arms: [0.12, -0.75, 0.75],
        fores: [0, -0.8, 0.6],
        legs: [0.22, -0.55, 0.95],
        shins: [0.1, -1, -0.65],
      }),
      k,
    ),
  /** A sprinting child losing balance on the wet floor. */
  stumble: (p: number, k: number) =>
    mix(
      gait(p, 0.95, 1.6, 1.1, 1.4, 0.3),
      pose({
        root: [-0.35, 0, 0.35],
        arms: [1, 0.4, 0.1],
        fores: [1, 0.7, 0.2],
        legL: [0.3, -0.7, 0.8],
        shinL: [0.2, -0.8, 0.5],
        legR: [0.2, -1, -0.2],
        shinR: [0.1, -1, -0.3],
      }),
      k,
    ),
  /** Pressed in a crowd, on tiptoe to see over the others. */
  jostle: (t: number, k: number) => {
    const s = sin(t * (1.6 + (k % 5) * 0.18) + k * 1.7);
    return pose({
      root: [0.05 + 0.05 * s, 0.35 * sin(t * 0.7 + k), 0.07 * s],
      spine: [0.02, 0.12 * s, 0.05 * s],
      head: [-0.12 + 0.1 * abs(s), 0.6 * sin(t * 0.9 + k * 2), 0],
      armL: k % 4 === 0 ? [0.25, 0.9, 0.35] : [0.16, -0.85, 0.35 + 0.15 * s],
      foreL: k % 4 === 0 ? [0.2 * s, 1, 0.2] : [-0.3, 0.1, 0.9],
      armR: [0.14, -0.9, 0.3 - 0.15 * s],
      foreR: [-0.2, k % 3 === 0 ? 0.5 : -0.2, 0.85],
      legL: [0.08, -1, 0.05],
      feet: [max(0, s) * 0.35, max(0, s) * 0.35],
    });
  },
} as const;
