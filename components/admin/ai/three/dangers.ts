import * as THREE from "three";
import type { Sim } from "@/lib/ai/engine";
import type { Incident, ScriptedKind } from "@/lib/ai/incidents";
import { route, ZONES, type Vec } from "@/lib/ai/site-plan";
import { Fire, Particles, Spray } from "./effects";
import { hash, Human, PEOPLE_SCALE, type Look, type Wardrobe } from "./people";
import { ACTS, CLIPS, JOINT, mix, type Pose } from "./pose";
import { FLOOR, RIVER, TOWER, WATER } from "./site";
import type { Water } from "./water";

/**
 * One small staged scene per danger. Each has its own people, body language, props and camera angle,
 * so it can be told apart at a glance. Injuries are never shown; rescues always end calmly.
 */
export type Stage = {
  people: Wardrobe;
  water: Water;
  sim: Sim;
  still: boolean;
  /** Lights that always exist, so the shaders never have to be rebuilt mid-scene. */
  lamp: THREE.PointLight;
  beam: THREE.SpotLight;
};
type Spot3 = readonly [number, number, number];
export type Place = { x: number; y: number; z: number; heading: number; pose: Pose };
type Moment = {
  /** Seconds, for looping movements. */
  t: number;
  dt: number;
  /** Seconds since the danger began, on the simulation's own clock during a drill. */
  age: number;
  /** Seconds since someone arrived to help, 0 before. */
  help: number;
  incident: Incident;
};

export abstract class Danger {
  readonly group = new THREE.Group();
  /** People the camera's analysis follows: frame and skeleton. */
  subjects: Human[] = [];
  /** Things it follows: smoke, a bag, boxes. Centre and size in metres. */
  things: { at: THREE.Vector3; w: number; h: number }[] = [];
  /** Where the surveillance camera hangs, and what it looks at. */
  camera: { from: Spot3; to: Spot3; fov?: number } | null = null;
  /** Centre of the warning rings. */
  mark: Spot3 | null = null;
  private readonly humans: Human[] = [];
  private readonly cleanup: (() => void)[] = [];

  constructor(protected readonly stage: Stage) {}

  abstract update(m: Moment): void;
  /** What the employee sent there does once arrived. */
  responder?(m: Moment): Place;

  protected human(look: Look): Human {
    const h = new Human(this.stage.people[look.avatar], look);
    h.detail(0);
    this.humans.push(h);
    this.group.add(h.group);
    return h;
  }

  protected put(h: Human, x: number, y: number, z: number, heading: number) {
    h.group.position.set(x, y, z);
    h.group.rotation.y = heading;
  }

  protected mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    this.group.add(mesh);
    this.cleanup.push(() => {
      g.dispose();
      m.dispose();
    });
    return mesh;
  }

  protected own<T extends { dispose(): void }>(thing: T): T {
    this.cleanup.push(() => thing.dispose());
    return thing;
  }

  dispose() {
    this.stage.lamp.intensity = this.stage.beam.intensity = 0;
    for (const h of this.humans) h.dispose();
    for (const f of this.cleanup) f();
    this.group.removeFromParent();
  }
}

const { sin, cos, PI, min, max, atan2, hypot } = Math;
const ease = (k: number) => {
  const x = THREE.MathUtils.clamp(k, 0, 1);
  return x * x * (3 - 2 * x);
};
const between = (a: number, b: number, k: number) => a + (b - a) * ease(k);
const plain = (color: string, roughness = 0.8, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });
/** Height of a floating or swimming body, whose pose is measured from the hips. */
const afloat = (h: Human, share: number) => WATER - h.height * share;

/** Chevrons on the ground along a route; `show` reveals a share of them. */
class Trail {
  readonly mesh: THREE.InstancedMesh;
  private readonly total: number;

  constructor(points: readonly Vec[], color: string) {
    const marks: { x: number; z: number; turn: number }[] = [];
    let carry = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!;
      const b = points[i]!;
      const length = hypot(b.x - a.x, b.z - a.z);
      if (length < 0.01) continue;
      const turn = atan2(b.x - a.x, b.z - a.z);
      let d = carry;
      for (; d < length; d += 1.25)
        marks.push({
          x: a.x + ((b.x - a.x) * d) / length,
          z: a.z + ((b.z - a.z) * d) / length,
          turn,
        });
      carry = d - length;
    }
    const s = new THREE.Shape();
    s.moveTo(-0.42, -0.3);
    s.lineTo(0, 0.18);
    s.lineTo(0.42, -0.3);
    s.lineTo(0.42, 0);
    s.lineTo(0, 0.48);
    s.lineTo(-0.42, 0);
    s.closePath();
    const g = new THREE.ShapeGeometry(s);
    g.rotateX(PI / 2);
    this.total = marks.length;
    this.mesh = new THREE.InstancedMesh(
      g,
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      }),
      max(1, marks.length),
    );
    const o = new THREE.Object3D();
    marks.forEach((m, i) => {
      o.position.set(m.x, 0.17, m.z);
      o.rotation.y = m.turn;
      o.updateMatrix();
      this.mesh.setMatrixAt(i, o.matrix);
    });
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.count = 0;
  }

  show(share: number) {
    this.mesh.count = Math.round(THREE.MathUtils.clamp(share, 0, 1) * this.total);
  }
  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}

/** A blanket or towel around the shoulders. */
function towel(h: Human, color: string) {
  const g = new THREE.CylinderGeometry(0.2, 0.3, 0.46, 16, 3, true, PI * 0.2, PI * 1.6);
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, m);
  mesh.castShadow = true;
  mesh.visible = false;
  const holder = new THREE.Group();
  holder.add(mesh);
  mesh.rotation.y = PI;
  h.hold(holder, JOINT.chest, new THREE.Matrix4().makeTranslation(0, -0.06, -0.02));
  return {
    set on(v: boolean) {
      mesh.visible = v;
    },
    dispose() {
      g.dispose();
      m.dispose();
    },
  };
}

// --- in the water -------------------------------------------------------------------

/** Shared by the two rescues from the water: towed to the edge, then looked after on the deck. */
function rescuePath(from: Vec, edge: Vec, deck: Vec, help: number) {
  const tow = ease(help / 4.5);
  const out = ease((help - 4.7) / 1.1);
  return {
    x: between(from.x + (edge.x - from.x) * tow, deck.x, out),
    z: between(from.z + (edge.z - from.z) * tow, deck.z, out),
    out,
  };
}

class ChildInWater extends Danger {
  private readonly child = this.human({
    avatar: "Male_Child_01",
    top: "#e8590c",
    bottom: "#d9480f",
    scale: 0.8,
  });
  private readonly spray = this.own(new Spray(110));
  private readonly wrap = this.own(towel(this.child, "#f4f1ea"));
  private lastRing = 0;
  private readonly from: Vec;

  constructor(stage: Stage, spot: Vec) {
    super(stage);
    this.from = spot;
    this.subjects = [this.child];
    this.camera = {
      from: [spot.x + 4.2, 4.6, spot.z + 6.4],
      to: [spot.x + 0.2, 0, spot.z - 0.2],
      fov: 36,
    };
    this.mark = [spot.x, 0, spot.z];
    this.group.add(this.spray.particles.mesh);
  }

  update({ t, dt, age, help }: Moment) {
    const { child, from } = this;
    if (help > 0) {
      const at = rescuePath(from, { x: 16.4, z: 13.6 }, { x: 18.1, z: 13.6 }, help);
      const y = between(afloat(child, 0.05), FLOOR, at.out);
      this.put(child, at.x, y, at.z, at.out > 0.1 ? PI / 2 : -PI / 2);
      child.update(at.out > 0.4 ? ACTS.recover(t) : ACTS.towed(t), dt, 0.1);
      this.wrap.on = at.out > 0.9;
      this.spray.update(dt, 0.12 * (1 - at.out), 0.3);
      this.spray.particles.mesh.position.set(at.x, WATER, at.z);
      return;
    }
    // Going under a little longer each time, then back up for a gasp.
    const worse = min(1, age / 25);
    const wave = sin(t * 1.55) + 0.4 * sin(t * 0.63 + 1);
    const sink = max(0, wave) * (0.1 + worse * 0.09);
    const x = from.x + 0.22 * sin(t * 0.5);
    const z = from.z + 0.18 * cos(t * 0.4);
    const start = ease(age / 1.5);
    this.put(child, x, afloat(child, 0.355) - sink * start, z, 0.45 + 0.35 * sin(t * 0.45));
    child.update(mix(CLIPS.splash(t * 0.7), ACTS.drowning(t), start), dt, 0.35);
    this.spray.particles.mesh.position.set(x, WATER, z);
    this.spray.update(dt, 0.8 - sink * 2, 0.62);
    if (t - this.lastRing > 0.42) {
      this.lastRing = t;
      this.stage.water.ring(x + 0.25 * sin(t * 5), z + 0.25 * cos(t * 7), 0.35);
    }
  }

  responder({ t, help }: Moment): Place {
    const at = rescuePath(this.from, { x: 16.4, z: 13.6 }, { x: 18.1, z: 13.6 }, help);
    if (at.out > 0.1)
      return { x: at.x + 0.1, y: FLOOR * at.out, z: at.z - 0.95, heading: 0, pose: ACTS.crouch(t) };
    return { x: at.x + 0.95, y: -0.95, z: at.z, heading: -PI / 2, pose: ACTS.tow(t) };
  }
}

class LifelessSwimmer extends Danger {
  private readonly body = this.human({
    avatar: "Sports_Male_01",
    bottom: "#1f4e79",
    hair: "#17100c",
  });
  private readonly friend = this.human({
    avatar: "Sports_Female_01",
    top: "#2a6f7f",
    hair: "#17100c",
  });
  private lastRing = 0;
  private readonly from: Vec;

  constructor(stage: Stage, spot: Vec) {
    super(stage);
    this.from = spot;
    this.subjects = [this.body];
    // Almost straight down: the outline of the body on the water says it all.
    this.camera = {
      from: [spot.x + 2.4, 7.2, spot.z + 4.2],
      to: [spot.x, 0, spot.z - 0.1],
      fov: 34,
    };
    this.mark = [spot.x, 0, spot.z];
  }

  update({ t, dt, age, help }: Moment) {
    const { body, from, friend } = this;
    this.put(friend, from.x - 3.2, -1.62, from.z + 1.6, 1.2);
    friend.update(help > 0 || age > 45 ? ACTS.shocked(t) : CLIPS.wade(t * 0.25), dt, 0.06);
    if (help > 0) {
      const at = rescuePath(from, { x: 14.4, z: -16.6 }, { x: 16.4, z: -16.6 }, help);
      this.put(
        body,
        at.x,
        between(afloat(body, 0.04), FLOOR, at.out),
        at.z,
        between(-PI / 2, 0, at.out),
      );
      body.update(at.out > 0.3 ? ACTS.down(t * 0.6) : ACTS.towed(t), dt, 0.1);
      return;
    }
    const stopped = ease((age - 1.6) / 2.2);
    const turn = 0.6 + 0.12 * sin(t * 0.16);
    const drift = 0.35 * sin(t * 0.12);
    const swim = (1 - stopped) * (1.6 - age) * 0.9;
    this.put(
      body,
      from.x + drift - sin(turn) * max(0, swim),
      afloat(body, 0.055) + 0.02 * sin(t * 0.9),
      from.z + 0.25 * cos(t * 0.1) - cos(turn) * max(0, swim),
      turn,
    );
    body.update(mix(CLIPS.breast(t * 0.7), ACTS.lifeless(t), stopped), dt, 0.12);
    if (t - this.lastRing > 2.6) {
      this.lastRing = t;
      this.stage.water.ring(from.x + drift, from.z, 0.22);
    }
  }

  responder({ t, help }: Moment): Place {
    const at = rescuePath(this.from, { x: 14.4, z: -16.6 }, { x: 16.4, z: -16.6 }, help);
    if (at.out > 0.1)
      return {
        x: at.x + 0.85,
        y: FLOOR * at.out,
        z: at.z - 0.55,
        heading: -PI / 2,
        pose: ACTS.firstAid(t),
      };
    return { x: at.x + 1.25, y: -1.4, z: at.z, heading: -PI / 2, pose: ACTS.tow(t) };
  }
}

class ToddlerAtEdge extends Danger {
  private readonly child = this.human({
    avatar: "Female_Child_01",
    top: "#e85d75",
    bottom: "#f6d9de",
    hair: "#4a3020",
    scale: 0.7,
  });
  private readonly ball: THREE.Group;

  constructor(stage: Stage, spot: Vec) {
    super(stage);
    this.subjects = [this.child];
    this.camera = { from: [spot.x + 3.8, 3.6, -13.6], to: [spot.x + 0.4, 0.3, -8.9], fov: 36 };
    this.mark = [spot.x, 0.1, spot.z];
    this.ball = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const g = new THREE.SphereGeometry(0.24, 6, 16, (i / 6) * PI * 2, PI / 3);
      this.ball.add(this.mesh(g, plain(["#e63946", "#ffffff", "#2a7fba"][i % 3]!, 0.35)));
    }
    this.group.add(this.ball);
  }

  update({ t, dt, help, incident }: Moment) {
    const x0 = incident.spot.x;
    this.ball.position.set(
      x0 + 0.75 + 0.2 * sin(t * 0.4),
      WATER + 0.14 + 0.03 * sin(t * 1.6),
      -10 + 0.15 * cos(t * 0.5),
    );
    this.ball.rotation.set(0.4 + t * 0.15, t * 0.2, 0.3);
    if (help > 0) {
      this.put(this.child, x0, FLOOR, between(-8.7, -7, help / 2), between(PI, PI * 2, help / 2));
      this.child.update(help < 2 ? CLIPS.walk(t * 1.6) : CLIPS.stand(t * 0.2), dt);
      return;
    }
    // Toddles along the coping, then leans out towards the ball.
    const loop = t % 9;
    const walking = loop < 3.4;
    const x = walking
      ? between(x0 - 1.4, x0 + 0.55, loop / 3.4)
      : between(x0 + 0.55, x0 - 1.4, (loop - 8) / 1);
    const facing = walking ? between(PI / 2, PI * 0.95, (loop - 2.8) / 0.6) : PI * 0.95;
    this.put(this.child, x, FLOOR + 0.04, -8.82, loop > 8 ? -PI / 2 : facing);
    this.child.update(walking || loop > 8 ? CLIPS.walk(t * 1.7) : ACTS.reach(t), dt, 0.14);
  }

  responder({ t, incident }: Moment): Place {
    return { x: incident.spot.x + 0.05, y: FLOOR, z: -6.05, heading: PI, pose: ACTS.crouch(t) };
  }
}

class NightSwim extends Danger {
  private readonly a = this.human({ avatar: "Sports_Male_01", bottom: "#c8452f" });
  private readonly b = this.human({ avatar: "Sports_Male_04", top: "#25384a", bottom: "#25384a" });
  private readonly spray = this.own(new Spray(50));
  private readonly towels = [
    this.own(towel(this.a, "#dbe7ea")),
    this.own(towel(this.b, "#e8b04a")),
  ];
  private lastRing = 0;

  constructor(stage: Stage) {
    super(stage);
    this.subjects = [this.a, this.b];
    this.camera = { from: [22.4, 4.4, 14.2], to: [28.8, 0, 17], fov: 42 };
    this.mark = [29, 0, 17];
    // Clothes and shoes left at the edge.
    const heap = new THREE.SphereGeometry(0.32, 14, 8);
    heap.scale(1.2, 0.35, 0.9);
    this.mesh(heap, plain("#3d5a73", 0.95), 25.3, 0.14, 19);
    const shirt = new THREE.SphereGeometry(0.26, 12, 8);
    shirt.scale(1.1, 0.3, 1);
    this.mesh(shirt, plain("#d8cfc0", 0.95), 25.7, 0.16, 19.5);
    for (const x of [25.05, 25.25])
      this.mesh(new THREE.BoxGeometry(0.11, 0.07, 0.29), plain("#b5442e"), x, 0.12, 19.65);
    stage.beam.position.set(24.4, 1.6, 13.4);
    stage.beam.target.position.set(27, 0, 17);
    this.group.add(this.spray.particles.mesh);
  }

  update({ t, dt, help }: Moment) {
    const out = ease((help - 0.4) / 2);
    [this.a, this.b].forEach((h, i) => {
      const lap = -2.55 + 0.5 * sin(t * 0.16 + i * 0.35) + i * 0.24;
      const r = 0.8 - i * 0.06;
      const x = RIVER.x + cos(lap) * RIVER.rx * r;
      const z = RIVER.z - sin(lap) * RIVER.rz * r;
      const way = cos(t * 0.16 + i * 0.35) > 0 ? 1 : -1;
      const swims = i === 0;
      const y = swims ? afloat(h, 0.0) : -1.05;
      const heading = atan2(-sin(lap) * way, -cos(lap) * way);
      this.put(
        h,
        between(x, 25.2, out),
        between(y, FLOOR, out),
        between(z, 15.6 + i * 1.1, out),
        out > 0.5 ? PI * 1.2 : swims ? heading : heading + PI,
      );
      h.update(
        out > 0.4
          ? CLIPS.wait(t * 0.12 + i * 0.4)
          : swims
            ? CLIPS.breast(t * 0.65)
            : CLIPS.splash(t * 0.9),
        dt,
        0.12,
      );
      this.towels[i]!.on = out > 0.9;
      if (i === 1) this.spray.particles.mesh.position.set(x, WATER, z);
      if (out < 0.1 && t - this.lastRing > 0.55) {
        this.lastRing = t;
        this.stage.water.ring(x, z, 0.6);
      }
    });
    this.spray.update(dt, out > 0 ? 0 : 0.45, 0.6);
    this.stage.beam.intensity = help > 0 ? 60 : 0;
  }

  responder({ t }: Moment): Place {
    return { x: 24.6, y: FLOOR, z: 13.6, heading: 0.3, pose: ACTS.halt(t) };
  }
}

// --- people ---------------------------------------------------------------------------

class Fight extends Danger {
  private readonly a = this.human({ avatar: "Male_Adult_01", top: "#c8392b", bottom: "#27313b" });
  private readonly b = this.human({ avatar: "Sports_Male_04", top: "#e8e4da", bottom: "#1d4f7c" });
  private readonly crowd = [
    this.human({ avatar: "Female_Adult_06", top: "#6b8f71", bottom: "#efe6d6" }),
    this.human({ avatar: "Sports_Male_01", bottom: "#f2b134" }),
    this.human({ avatar: "Male_Child_02", top: "#f2b134", bottom: "#2b3a48" }),
    this.human({ avatar: "Male_Adult_01", top: "#8fb8cf", bottom: "#6a5a48", hair: "#5a4030" }),
  ];

  constructor(
    stage: Stage,
    private readonly spot: Vec,
  ) {
    super(stage);
    this.subjects = [this.a, this.b];
    this.camera = { from: [spot.x - 5.4, 3.9, spot.z + 5], to: [spot.x, 0.95, spot.z], fov: 36 };
    this.mark = [spot.x, 0.1, spot.z];
  }

  update({ t, dt, age, help }: Moment) {
    const { x, z } = this.spot;
    const apart = ease(help / 1.6);
    const turn = 0.5 * sin(t * 0.35) + 0.25;
    const push = 0.09 * sin(t * 3.1);
    const gap = between(0.46, 1.75, apart);
    for (const [h, side] of [
      [this.a, -1],
      [this.b, 1],
    ] as const) {
      const a = turn * (1 - apart);
      this.put(
        h,
        x + cos(a) * gap * side + push * (1 - apart),
        FLOOR,
        z + sin(a) * gap * side,
        (side < 0 ? PI / 2 : -PI / 2) - a,
      );
      h.update(
        apart > 0.3
          ? side < 0
            ? ACTS.angry(t)
            : CLIPS.wait(t * 0.15)
          : ACTS.fight(t * 1.05, side < 0 ? 0 : 1),
        dt,
        apart > 0.3 ? 0.08 : 0.4,
      );
    }
    // The others step back and form a ring.
    const back = 0.6 * ease(age / 6) + apart * 0.5;
    (
      [
        [-1.6, -2.1, (n: number) => ACTS.shocked(n)],
        [1.7, -2.2, (n: number) => ACTS.phone(n)],
        [2.9, -0.7, (n: number) => ACTS.shocked(n + 2)],
        [0.2, -2.9, (n: number) => ACTS.callHelp(n)],
      ] as const
    ).forEach(([dx, dz, act], i) => {
      const k = 1 + back / 3;
      const h = this.crowd[i]!;
      this.put(h, x + dx * k, FLOOR, z + dz * k, atan2(-dx, -dz));
      h.update(apart > 0.8 ? CLIPS.stand(t * 0.2 + i * 0.3) : act(t), dt, 0.1);
    });
  }

  responder({ t }: Moment): Place {
    return {
      x: this.spot.x,
      y: FLOOR,
      z: this.spot.z + 0.1,
      heading: -0.5,
      pose: ACTS.separate(t),
    };
  }
}

class Fall extends Danger {
  private readonly body = this.human({
    avatar: "Male_Adult_01",
    top: "#2a9d8f",
    bottom: "#e8dfcf",
    hair: "#5a5048",
  });

  constructor(
    stage: Stage,
    private readonly spot: Vec,
  ) {
    super(stage);
    this.subjects = [this.body];
    this.camera = {
      from: [spot.x - 2.6, 3.6, spot.z + 4.6],
      to: [spot.x + 0.1, 0.2, spot.z - 0.1],
      fov: 36,
    };
    this.mark = [spot.x, 0.1, spot.z];
    // The puddle that explains the fall, and a sandal thrown aside.
    const s = new THREE.Shape();
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * PI * 2;
      const r = 0.95 + 0.22 * sin(a * 3 + 1) + 0.12 * sin(a * 5);
      if (i === 0) s.moveTo(cos(a) * r * 1.5, sin(a) * r * 0.8);
      else s.lineTo(cos(a) * r * 1.5, sin(a) * r * 0.8);
    }
    const g = new THREE.ShapeGeometry(s);
    g.rotateX(-PI / 2);
    const puddle = this.mesh(
      g,
      new THREE.MeshStandardMaterial({
        color: "#a9c3cd",
        roughness: 0.03,
        metalness: 0.1,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        envMapIntensity: 2.2,
      }),
      spot.x + 0.1,
      FLOOR + 0.012,
      spot.z + 0.5,
    );
    puddle.castShadow = false;
    const sole = new THREE.CapsuleGeometry(0.06, 0.18, 3, 10);
    sole.scale(1, 1, 0.3);
    sole.rotateX(PI / 2);
    this.mesh(sole, plain("#1c2b36"), spot.x + 1.35, FLOOR + 0.03, spot.z + 0.9).rotation.y = 0.9;
  }

  update({ t, dt, age, help }: Moment) {
    const { x, z } = this.spot;
    const slip = ease((age - 1.3) / 0.35);
    const lying = ease((age - 1.6) / 0.45);
    const walkX = min(0, (age - 1.3) * 1.15);
    this.put(this.body, x + walkX + slip * 0.25, FLOOR, z, PI / 2);
    if (help > 3.2) this.body.update(ACTS.sitUp(t), dt, 0.05);
    else if (lying > 0) this.body.update(mix(ACTS.slip(), ACTS.down(t), lying), dt, 0.32);
    else this.body.update(mix(CLIPS.walk(t * 1.1), ACTS.slip(), slip), dt, 0.4);
  }

  responder({ t }: Moment): Place {
    return {
      x: this.spot.x - 0.1,
      y: FLOOR,
      z: this.spot.z + 0.92,
      heading: PI,
      pose: ACTS.firstAid(t),
    };
  }
}

class Running extends Danger {
  private readonly kids = [
    this.human({ avatar: "Male_Child_02", top: "#f2b134", bottom: "#1d6fa3", scale: 0.9 }),
    this.human({
      avatar: "Female_Child_01",
      top: "#2a9d8f",
      bottom: "#2a9d8f",
      hair: "#3c281b",
      scale: 0.88,
    }),
    this.human({ avatar: "Male_Child_01", top: "#e4572e", bottom: "#23395b", scale: 0.84 }),
  ];
  private readonly spray = this.own(new Spray(40));

  constructor(
    stage: Stage,
    private readonly spot: Vec,
  ) {
    super(stage);
    this.subjects = [...this.kids];
    this.camera = {
      from: [spot.x + 7.6, 4.4, spot.z - 4.6],
      to: [spot.x - 0.4, 0.5, spot.z + 0.1],
      fov: 40,
    };
    this.mark = [spot.x, 0.1, spot.z - 0.2];
    this.group.add(this.spray.particles.mesh);
  }

  update({ t, dt, help }: Moment) {
    const { x, z } = this.spot;
    this.kids.forEach((h, i) => {
      if (help > 0) {
        this.put(
          h,
          h.group.position.x + (x - 1 + i * 1 - h.group.position.x) * 0.05,
          FLOOR,
          h.group.position.z + (z + 0.3 - h.group.position.z) * 0.05,
          PI,
        );
        h.update(i === 1 ? CLIPS.wait(t * 0.15) : CLIPS.stand(t * 0.2 + i * 0.3), dt, 0.08);
        return;
      }
      // A chase along the wet edge and back.
      const a = t * 0.78 - i * 0.36;
      const px = x + 5.4 * cos(a);
      const pz = z - 0.35 + 0.75 * sin(a) + (i - 1) * 0.12;
      const heading = atan2(-5.4 * sin(a), 0.75 * cos(a));
      this.put(h, px, FLOOR, pz, heading);
      h.group.rotation.z = 0;
      const wobble = i === 2 ? ease(sin(t * 0.9) * 4 - 2.7) : 0;
      h.update(ACTS.stumble(t * 2.1 + i * 0.3, wobble), dt, 0.5);
      if (i === 0) this.spray.particles.mesh.position.set(px, FLOOR, pz);
    });
    this.spray.update(dt, help > 0 ? 0 : 0.5, 0.2);
  }

  responder({ t }: Moment): Place {
    return {
      x: this.spot.x,
      y: FLOOR,
      z: this.spot.z - 1.5,
      heading: 0,
      pose: mix(CLIPS.talk(t * 0.4), ACTS.halt(t), 0.5),
    };
  }
}

class CrowdOnTower extends Danger {
  private readonly group19: Human[];

  constructor(stage: Stage) {
    super(stage);
    const looks: Look[] = [
      { avatar: "Sports_Male_01", bottom: "#e4572e" },
      { avatar: "Male_Child_01", top: "#1d6fa3", bottom: "#1d6fa3" },
      { avatar: "Sports_Female_01", top: "#d1495b" },
      { avatar: "Male_Child_02", top: "#f2b134", bottom: "#23395b" },
      { avatar: "Sports_Male_04", top: "#2a9d8f", bottom: "#23395b" },
      { avatar: "Female_Child_01", top: "#e85d75", bottom: "#e85d75", hair: "#2a1c14" },
    ];
    this.group19 = Array.from({ length: 19 }, (_, i) => {
      const h = this.human({ ...looks[i % looks.length]!, scale: 0.94 + hash(i) * 0.1 });
      h.detail(1);
      return h;
    });
    this.subjects = this.group19;
    this.camera = {
      from: [TOWER.x + 6.6, TOWER.y + 2.5, TOWER.z + 8.2],
      to: [TOWER.x - 0.2, TOWER.y + 0.9, TOWER.z + 0.1],
      fov: 36,
    };
    this.mark = [TOWER.x, TOWER.y, TOWER.z];
  }

  update({ t, dt, help }: Moment) {
    this.group19.forEach((h, i) => {
      // A spiral keeps everyone packed without overlapping.
      const a = i * 2.39996;
      const r = 0.56 * Math.sqrt(i + 0.4);
      const x = TOWER.x + max(-2.2, min(2.2, cos(a) * r)) + 0.05 * sin(t * 1.3 + i);
      const z = TOWER.z + max(-2.2, min(2.2, sin(a) * r)) + 0.05 * cos(t * 1.1 + i * 2);
      const leaves = help > 0 && i >= 10;
      if (leaves) {
        // Down the stairs again, one after the other.
        const k = ease((help - (18 - i) * 0.45) / 5);
        const sx = TOWER.x + TOWER.half - 0.8;
        const sz = between(TOWER.z + TOWER.half, TOWER.z + TOWER.half + 8.6, k);
        const join = ease(k * 8);
        this.put(h, between(x, sx, join), TOWER.y * (1 - k), between(z, sz, join), 0);
        h.update(k > 0 && k < 1 ? CLIPS.walk(t * 1.2 + i * 0.2) : CLIPS.stand(t * 0.2), dt);
        return;
      }
      this.put(h, x, TOWER.y, z, -PI / 2 + 0.7 * sin(i * 3.1));
      h.update(help > 5 ? CLIPS.wait(t * 0.12 + i * 0.13) : ACTS.jostle(t, i), dt, 0.12);
    });
  }

  responder({ t }: Moment): Place {
    return {
      x: TOWER.x + TOWER.half - 2.2,
      y: FLOOR,
      z: TOWER.z + TOWER.half + 9.6,
      heading: 0,
      pose: ACTS.halt(t),
    };
  }
}

class LostChild extends Danger {
  private readonly child = this.human({
    avatar: "Male_Child_02",
    top: "#ff7a1a",
    bottom: "#ff7a1a",
    scale: 0.8,
  });
  private readonly father = this.human({
    avatar: "Male_Adult_01",
    top: "#2f6f8f",
    bottom: "#3a3f45",
  });
  private readonly trail: Trail;
  private x: number;

  constructor(
    stage: Stage,
    private readonly spot: Vec,
  ) {
    super(stage);
    this.x = spot.x;
    this.subjects = [this.child];
    this.camera = {
      from: [spot.x + 4.2, 3.7, spot.z - 5],
      to: [spot.x - 0.2, 0.5, spot.z],
      fov: 36,
    };
    this.mark = [spot.x, 0.1, spot.z];
    const start = { x: -5, z: 9 };
    const pool = { x: 0, z: -6.5 };
    const slides = { x: 42, z: -6.5 };
    this.trail = this.own(
      new Trail(
        [
          start,
          ...route(start, "grand-bassin", pool),
          ...route(pool, "toboggans", slides),
          ...route(slides, "riviere", spot),
        ],
        "#f2a516",
      ),
    );
    this.group.add(this.trail.mesh);
  }

  update({ t, dt, age, help }: Moment) {
    const { spot, stage } = this;
    const from = stage.sim.drill ? (stage.sim.drill.marks.repere ?? Infinity) : 10;
    this.trail.show(stage.still && from === 10 ? 1 : (age - from + 1) / 5);
    this.put(this.father, -5 + 1.6 * sin(t * 0.35), FLOOR, 1.6, 0.6 * sin(t * 0.35 + 1.5) + PI / 2);
    this.father.update(ACTS.callHelp(t * 0.7), dt, 0.1);
    if (help > 0) {
      this.put(this.child, this.x, FLOOR, spot.z, this.child.group.rotation.y * 0.94);
      this.child.update(CLIPS.stand(t * 0.2), dt, 0.06);
      return;
    }
    // A few hesitant steps, a stop to look around, and back.
    const loop = t % 12;
    const steps = loop < 2.2 || (loop > 6 && loop < 8.2);
    const way = loop < 6 ? 1 : -1;
    const u = loop < 6 ? ease(loop / 2.2) : 1 - ease((loop - 6) / 2.2);
    this.x = spot.x - 0.9 + u * 1.6;
    this.put(this.child, this.x, FLOOR, spot.z, steps ? (way * PI) / 2 : PI + 0.4 * sin(t * 0.8));
    this.child.update(steps ? CLIPS.walk(t * 1.15) : ACTS.lost(t), dt, 0.12);
  }

  responder({ t }: Moment): Place {
    return { x: this.x, y: FLOOR, z: this.spot.z + 1, heading: PI, pose: ACTS.crouch(t) };
  }
}

/** The same sunbed as the others, built around its middle. */
function buildSunbed(
  add: (
    g: THREE.BufferGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
    rx?: number,
  ) => void,
) {
  add(new THREE.BoxGeometry(0.76, 0.08, 1.35), "#f6f4ef", 0, 0.36, 0.35);
  add(new THREE.BoxGeometry(0.7, 0.09, 1.33), "#f3dcb8", 0, 0.445, 0.35);
  add(new THREE.BoxGeometry(0.76, 0.07, 0.8), "#f6f4ef", 0, 0.56, -0.6, 0.62);
  add(new THREE.BoxGeometry(0.7, 0.09, 0.78), "#f3dcb8", 0, 0.63, -0.6, 0.62);
  for (const x of [-0.33, 0.33])
    for (const z of [-0.15, 0.95])
      add(new THREE.BoxGeometry(0.05, 0.3, 0.05), "#c5ced3", x, 0.2, z);
}

class Collapse extends Danger {
  private readonly body = this.human({
    avatar: "Sports_Female_01",
    top: "#7a3b69",
    hair: "#6b625a",
    skin: "#f4e2d6",
  });
  private readonly neighbour = this.human({
    avatar: "Female_Adult_06",
    top: "#7aa0a8",
    bottom: "#f3ead9",
  });
  private readonly access: Trail;
  private shown = 0;

  constructor(
    stage: Stage,
    private readonly spot: Vec,
  ) {
    super(stage);
    const { x, z } = spot;
    this.subjects = [this.body];
    this.camera = { from: [x - 4.2, 3.6, z + 3.6], to: [x + 0.1, 0.45, z + 0.35], fov: 33 };
    this.mark = [x, 0.1, z];
    const bed = new THREE.Group();
    buildSunbed((g, color, bx, by, bz, rx = 0) => {
      const m = this.mesh(g, plain(color, 0.9), bx, by, bz);
      m.rotation.x = rx;
      bed.add(m);
    });
    bed.position.set(x, 0, z);
    bed.rotation.y = -PI / 2;
    this.group.add(bed);
    // What slipped from the hand: a bottle, a book, a straw hat.
    const bottle = new THREE.CylinderGeometry(0.045, 0.045, 0.24, 12);
    bottle.rotateZ(PI / 2);
    this.mesh(
      bottle,
      new THREE.MeshStandardMaterial({
        color: "#a8dcec",
        roughness: 0.1,
        transparent: true,
        opacity: 0.7,
      }),
      x - 0.3,
      0.13,
      z + 1,
    );
    const book = this.mesh(
      new THREE.BoxGeometry(0.2, 0.03, 0.28),
      plain("#c8452f"),
      x + 0.35,
      0.1,
      z + 0.85,
    );
    book.rotation.y = 0.5;
    const hat = new THREE.Group();
    hat.add(
      this.mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.015, 24), plain("#dcc08a", 0.95)),
      this.mesh(
        new THREE.SphereGeometry(0.14, 16, 8, 0, PI * 2, 0, PI / 2),
        plain("#d4b67c", 0.95),
      ),
    );
    hat.position.set(x + 0.75, 0.1, z + 0.75);
    this.group.add(hat);
    const gate = { x: -5, z: 9 };
    this.access = this.own(
      new Trail([gate, ...route(gate, "grand-bassin", { x: 15.4, z: -13 })], "#0fa3cf"),
    );
    this.group.add(this.access.mesh);
  }

  update({ t, dt, age, help, incident }: Moment) {
    const { x, z } = this.spot;
    // Local forward of the sunbed is towards the pool.
    this.put(this.body, x + 0.2, 0, z, -PI / 2);
    this.body.update(
      mix(CLIPS.sunbathe(t * 0.15), ACTS.slumped(t), ease((age - 1) / 2.4)),
      dt,
      0.09,
    );
    this.put(this.neighbour, x + 0.5, FLOOR, z + 2.1, PI + 0.2);
    this.neighbour.update(
      help > 0
        ? CLIPS.stand(t * 0.2)
        : age > 40 || !this.stage.sim.drill
          ? ACTS.callHelp(t)
          : CLIPS.wait(t * 0.12),
      dt,
      0.08,
    );
    if (incident.status !== "ouverte")
      this.shown = min(1, this.shown + (this.stage.still ? 1 : dt * 0.6));
    this.access.show(this.shown);
  }

  responder({ t }: Moment): Place {
    return {
      x: this.spot.x + 0.25,
      y: FLOOR,
      z: this.spot.z - 1,
      heading: 0,
      pose: ACTS.firstAid(t),
    };
  }
}

// --- access, fire and gas -----------------------------------------------------------------

class Intruder extends Danger {
  private readonly man = this.human({ avatar: "Male_Adult_01", top: "#3b3b46", bottom: "#c8452f" });

  constructor(stage: Stage) {
    super(stage);
    this.subjects = [this.man];
    this.camera = { from: [50.6, 4.6, 5], to: [55, 0.7, 10.1], fov: 40 };
    this.mark = [54.6, 0.1, 9.8];
  }

  update({ t, dt, help }: Moment) {
    if (help > 0) {
      this.put(this.man, 54.5, FLOOR, between(10.3, 8.6, help / 1.5), PI * 1.02);
      this.man.update(help < 1.5 ? CLIPS.walk(t) : CLIPS.wait(t * 0.12), dt, 0.1);
      return;
    }
    // Creeps from tank to tank and tries the valves.
    const loop = t % 16;
    const leg = loop < 8 ? 0 : 1;
    const u = loop % 8;
    const [a, b] = leg === 0 ? [54.5, 57] : [57, 54.5];
    const walking = u < 2.8;
    const x = between(a, b, u / 2.8);
    this.put(
      this.man,
      x,
      FLOOR,
      walking ? 10 : 10.32,
      walking ? (leg === 0 ? PI / 2 : -PI / 2) : 0,
    );
    this.man.update(walking ? ACTS.sneak(t * 0.85, 0.9 * sin(t * 1.3)) : ACTS.tamper(t), dt, 0.14);
  }

  responder({ t }: Moment): Place {
    return { x: 54.4, y: FLOOR, z: 6.4, heading: 0, pose: ACTS.angry(t) };
  }
}

/** Rising smoke that spreads as it climbs. */
class Plume {
  readonly particles: Particles;

  constructor(
    count: number,
    color: string,
    shade: string,
    private readonly shape: {
      size: number;
      grow: number;
      rise: number;
      speed: number;
      alpha: number;
    },
  ) {
    this.particles = new Particles(count, { kind: "cloud", color, shade });
  }

  update(t: number, power: number, spread: number, drift: Vec) {
    const { count } = this.particles;
    const { size, grow, rise, speed, alpha } = this.shape;
    for (let i = 0; i < count; i++) {
      const p = (t * speed + i / count) % 1;
      const a = i * 2.39996;
      const r = (0.15 + spread * hash(i) + p * (0.5 + spread * 0.5)) * 1;
      this.particles.set(
        i,
        cos(a) * r + drift.x * p * p + 0.25 * sin(t * 0.7 + i),
        p * rise * (0.8 + hash(i + 9) * 0.4),
        sin(a) * r + drift.z * p * p + 0.25 * cos(t * 0.6 + i * 2),
        size + p * grow * (0.7 + hash(i + 4) * 0.6),
        min(1, p * 7) * (1 - p) ** 1.3 * alpha * power,
        a + t * 0.12 * (i % 2 ? 1 : -1),
      );
    }
    this.particles.commit();
  }

  dispose() {
    this.particles.dispose();
  }
}

class KitchenSmoke extends Danger {
  private readonly cook = this.human({ avatar: "Chef_Female_01", top: "#ffffff" });
  private readonly smoke = this.own(
    new Plume(60, "#c9ced0", "#7d868b", {
      size: 0.5,
      grow: 2.1,
      rise: 5.2,
      speed: 0.16,
      alpha: 0.72,
    }),
  );
  private readonly ring: THREE.Mesh;

  constructor(stage: Stage) {
    super(stage);
    this.subjects = [this.cook];
    this.camera = { from: [-20.4, 4.6, -18.6], to: [-26.6, 1.3, -25.4], fov: 40 };
    this.mark = [-27, 0.1, -24.6];
    this.things = [{ at: new THREE.Vector3(-27.4, 1.2, -26.3), w: 2.2, h: 3 }];
    // The forgotten pan and its hot plate.
    this.mesh(
      new THREE.CylinderGeometry(0.25, 0.21, 0.13, 24),
      plain("#24292c", 0.4, 0.6),
      -27.4,
      1.18,
      -26.3,
    );
    const handle = this.mesh(
      new THREE.BoxGeometry(0.05, 0.03, 0.42),
      plain("#15181a"),
      -27.4,
      1.2,
      -25.9,
    );
    handle.rotation.y = 0.3;
    this.ring = this.mesh(
      new THREE.TorusGeometry(0.25, 0.018, 6, 28),
      new THREE.MeshBasicMaterial({ color: "#ff5a1f" }),
      -27.4,
      1.12,
      -26.3,
    );
    this.ring.rotation.x = PI / 2;
    this.smoke.particles.mesh.position.set(-27.4, 1.25, -26.2);
    this.group.add(this.smoke.particles.mesh);
  }

  update({ t, dt, age, help }: Moment) {
    const power = help > 0 ? max(0.12, 1 - help / 7) : 0.45 + 0.55 * min(1, age / 15);
    this.smoke.update(t, power, 0.2, { x: 1.6, z: 1.4 });
    this.ring.visible = help < 1.5;
    this.put(this.cook, -25.6, FLOOR, between(-24.9, -23.2, help > 0 ? help / 2 : 0), PI * 1.22);
    this.cook.update(help > 2 ? CLIPS.stand(t * 0.2) : ACTS.cough(t), dt, 0.2);
  }

  responder({ t }: Moment): Place {
    return { x: -28.7, y: FLOOR, z: -25.15, heading: PI, pose: ACTS.tamper(t) };
  }
}

function cardboard(
  add: Danger["group"],
  make: (g: THREE.BufferGeometry, m: THREE.Material) => THREE.Mesh,
  list: readonly (readonly [number, number, number, number, number, number, number])[],
) {
  return list.map(([x, y, z, w, h, d, turn]) => {
    const box = new THREE.Group();
    const body = make(new THREE.BoxGeometry(w, h, d), plain("#b98a55", 0.95));
    const tape = make(new THREE.BoxGeometry(w * 1.005, h * 1.005, 0.07), plain("#d9bf8d", 0.5));
    const label = make(new THREE.BoxGeometry(0.02, h * 0.3, d * 0.3), plain("#f4f1e8", 0.8));
    label.position.set(-w / 2, h * 0.1, d * 0.22);
    box.add(body, tape, label);
    box.position.set(x, y + h / 2, z);
    box.rotation.y = turn;
    add.add(box);
    return box;
  });
}
const BLOCKED = [
  [-18.1, 0.06, -10.5, 0.85, 0.72, 0.85, 0.08],
  [-18.2, 0.06, -9.5, 0.9, 0.62, 0.8, -0.1],
  [-19.05, 0.06, -10.1, 0.6, 0.5, 0.6, 0.35],
  [-18.1, 0.78, -10.45, 0.72, 0.6, 0.7, -0.16],
  [-18.2, 0.68, -9.55, 0.66, 0.55, 0.62, 0.2],
  [-18.1, 1.38, -10.35, 0.56, 0.44, 0.52, 0.3],
] as const;

class BlockedExit extends Danger {
  private readonly boxes: THREE.Group[];
  private readonly waiter = this.human({
    avatar: "Male_Adult_01",
    top: "#f4f1ea",
    bottom: "#22282d",
  });

  constructor(stage: Stage) {
    super(stage);
    this.camera = { from: [-23.6, 3.7, -6.6], to: [-17.9, 0.95, -10.1], fov: 36 };
    this.mark = [-18.6, 0.1, -10];
    this.things = [{ at: new THREE.Vector3(-18.35, 0.05, -10), w: 1.7, h: 1.85 }];
    this.boxes = cardboard(this.group, (g, m) => this.mesh(g, m), BLOCKED);
  }

  update({ t, dt, help }: Moment) {
    this.boxes.forEach((b, i) => (b.visible = help < 1.6 + (this.boxes.length - 1 - i) * 1.3));
    this.things = help > 9 ? [] : this.things;
    // Someone tries the door, finds it blocked and turns round.
    const loop = t % 10;
    const there = loop < 3 ? ease(loop / 2.6) : 1 - ease((loop - 6.4) / 2.6);
    const walking = loop < 2.6 || (loop > 6.4 && loop < 9);
    this.put(
      this.waiter,
      -22.6 + there * 2.5,
      FLOOR,
      -9.4 + there * -0.3,
      loop < 6.4 ? PI / 2 : -PI / 2,
    );
    this.waiter.update(
      walking ? CLIPS.walk(t) : loop < 6.4 ? ACTS.shocked(t) : CLIPS.stand(0),
      dt,
      0.14,
    );
  }

  responder({ t, help }: Moment): Place {
    const u = (help / 1.3) % 1;
    const done = help > 9;
    return {
      x: done ? -20.2 : -19.6 - 0.6 * sin(u * PI),
      y: FLOOR,
      z: -10.4,
      heading: PI / 2 - (done ? 0 : ease(sin(u * PI)) * 1.6),
      pose: done ? CLIPS.stand(t * 0.2) : ACTS.lift(max(0, cos(u * PI * 2))),
    };
  }
}

class LeftBag extends Danger {
  constructor(stage: Stage, spot: Vec) {
    super(stage);
    const { x, z } = spot;
    this.camera = { from: [x - 3, 2.9, z + 3.4], to: [x, 0.3, z], fov: 30 };
    this.mark = [x, 0.08, z];
    this.things = [{ at: new THREE.Vector3(x, 0.05, z), w: 0.6, h: 0.78 }];
    const cloth = "#1b2126";
    const bag = new THREE.Group();
    const rounded = (w: number, h: number, d: number, r: number) => {
      const s = new THREE.Shape();
      s.moveTo(-w / 2 + r, 0);
      s.lineTo(w / 2 - r, 0);
      s.quadraticCurveTo(w / 2, 0, w / 2, r);
      s.lineTo(w / 2, h - r * 2);
      s.quadraticCurveTo(w / 2, h, 0, h);
      s.quadraticCurveTo(-w / 2, h, -w / 2, h - r * 2);
      s.lineTo(-w / 2, r);
      s.quadraticCurveTo(-w / 2, 0, -w / 2 + r, 0);
      const g = new THREE.ExtrudeGeometry(s, {
        depth: d,
        bevelSize: 0.03,
        bevelThickness: 0.03,
        bevelSegments: 3,
      });
      g.translate(0, 0.03, -d / 2);
      return g;
    };
    bag.add(
      this.mesh(rounded(0.4, 0.58, 0.18, 0.06), plain(cloth, 0.85)),
      this.mesh(rounded(0.3, 0.27, 0.07, 0.04), plain("#2a333a", 0.85), 0, 0.05, 0.15),
      this.mesh(
        new THREE.BoxGeometry(0.24, 0.012, 0.01),
        plain("#b9c2c7", 0.3, 0.8),
        0,
        0.26,
        0.232,
      ),
      this.mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 14, PI), plain("#39444c"), 0, 0.62, -0.03),
    );
    for (const s of [-1, 1]) {
      const strap = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.1, 0.56, -0.13),
        new THREE.Vector3(s * 0.15, 0.42, -0.25),
        new THREE.Vector3(s * 0.17, 0.2, -0.23),
        new THREE.Vector3(s * 0.15, 0.06, -0.13),
      ]);
      bag.add(this.mesh(new THREE.TubeGeometry(strap, 16, 0.022, 6), plain("#2f3940", 0.9)));
    }
    const tag = this.mesh(
      new THREE.BoxGeometry(0.07, 0.11, 0.01),
      plain("#e8572a", 0.6),
      0.16,
      0.42,
      0.13,
    );
    tag.rotation.z = 0.2;
    bag.add(tag);
    bag.scale.setScalar(PEOPLE_SCALE * 1.05);
    bag.position.set(x, 0.055, z);
    bag.rotation.set(-0.1, -0.65, 0);
    this.group.add(bag);
  }

  update() {}

  responder({ t, incident }: Moment): Place {
    return {
      x: incident.spot.x + 0.75,
      y: FLOOR,
      z: incident.spot.z - 0.5,
      heading: -0.95,
      pose: ACTS.crouch(t),
    };
  }
}

class ChlorineLeak extends Danger {
  private readonly gas = this.own(
    new Particles(150, { kind: "cloud", color: "#d5da55", shade: "#8f9a2c" }),
  );
  private readonly jet = this.own(
    new Particles(26, { kind: "cloud", color: "#eef08a", shade: "#b9c04a" }),
  );
  private readonly tape: THREE.Group;

  constructor(stage: Stage) {
    super(stage);
    this.camera = { from: [49.4, 6.4, 2.2], to: [55.4, 0.6, 10.6], fov: 44 };
    this.mark = [56.4, 0.1, 10.2];
    this.things = [{ at: new THREE.Vector3(56.6, 0.1, 10.6), w: 3, h: 1.9 }];
    this.jet.mesh.position.set(57, 0.62, 11);
    this.group.add(this.gas.mesh, this.jet.mesh);
    // Warning tape, stretched when someone arrives.
    this.tape = new THREE.Group();
    for (const z of [5.2, 11.6]) {
      this.tape.add(
        this.mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.15, 8), plain("#d1392a"), 46.1, 0.6, z),
      );
      this.tape.add(
        this.mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.08, 14), plain("#2a3136"), 46.1, 0.1, z),
      );
    }
    for (let i = 0; i < 16; i++)
      this.tape.add(
        this.mesh(
          new THREE.BoxGeometry(0.02, 0.11, 0.4),
          plain(i % 2 ? "#ffffff" : "#d1392a", 0.5),
          46.1,
          1.02 - 0.12 * sin(((i + 0.5) / 16) * PI),
          5.4 + i * 0.4,
        ),
      );
    this.group.add(this.tape);
  }

  update({ t, age, help }: Moment) {
    const spread = this.stage.still ? 0.6 : min(1, age / 45);
    this.tape.visible = help > 0;
    // Heavier than air: it creeps along the ground, then over the walls towards the river.
    for (let i = 0; i < this.gas.count; i++) {
      const share = (i + 0.5) / this.gas.count;
      const near = Math.sqrt(share) * (1 + spread * 9.5);
      const a = i * 2.39996 + 0.12 * sin(t * 0.2 + i);
      const toRiver = max(0, near - 2.5) * 0.62 * spread;
      this.gas.set(
        i,
        56.4 + cos(a) * near * 0.62 - toRiver,
        0.32 + hash(i) * (0.5 + 0.5 * spread) + 0.12 * sin(t * 0.5 + i),
        10.2 + sin(a) * near * 0.5 - toRiver * 0.12,
        1.5 + spread * 1.5 + hash(i + 2) * 0.9,
        (0.5 - share * 0.24) * min(1, age / 2.5 + 0.15),
        a + t * 0.06 * (i % 2 ? 1 : -1),
      );
    }
    this.gas.commit();
    for (let i = 0; i < this.jet.count; i++) {
      const p = (t * 1.3 + i / this.jet.count) % 1;
      this.jet.set(
        i,
        -p * 1.5 + 0.1 * sin(i * 5),
        p * 0.3 - p * p * 0.75,
        -p * 0.9 + 0.1 * cos(i * 3),
        0.12 + p * 0.95,
        (1 - p) * 0.75,
        i + t,
      );
    }
    this.jet.commit();
  }

  responder({ t }: Moment): Place {
    return { x: 44.6, y: FLOOR, z: 8, heading: -PI / 2, pose: ACTS.halt(t) };
  }
}

class Storm extends Danger {
  private readonly clouds = this.own(
    new Particles(110, { kind: "cloud", color: "#8d99a3", shade: "#2c363f" }),
  );
  private readonly bolts: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];

  constructor(stage: Stage) {
    super(stage);
    // From the promenade towards the sea, so the sky fills the picture.
    this.camera = { from: [12, 6.4, 6.5], to: [3, 4.6, -40], fov: 48 };
    this.mark = [10, 0.1, -7.4];
    this.group.add(this.clouds.mesh);
    for (let n = 0; n < 3; n++) {
      const points: THREE.Vector3[] = [];
      let x = 0;
      for (let i = 0; i <= 9; i++) {
        x += (hash(n * 20 + i) - 0.5) * 3.4;
        points.push(new THREE.Vector3(x, 22 - i * 2.5, 0));
      }
      const parts = [
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(points, false, "catmullrom", 0),
          40,
          0.16,
          5,
        ),
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(
            [
              points[4]!,
              points[4]!.clone().add(new THREE.Vector3(2.6, -2.8, 0)),
              points[4]!.clone().add(new THREE.Vector3(3.4, -6, 0)),
            ],
            false,
            "catmullrom",
            0,
          ),
          12,
          0.08,
          5,
        ),
      ];
      for (const g of parts) {
        const m = new THREE.MeshBasicMaterial({
          color: "#e6eeff",
          transparent: true,
          opacity: 0,
          toneMapped: false,
          depthWrite: false,
        });
        const mesh = this.mesh(g, m, -34 + n * 34, -1, -74) as THREE.Mesh<
          THREE.BufferGeometry,
          THREE.MeshBasicMaterial
        >;
        mesh.castShadow = false;
        mesh.userData.n = n;
        this.bolts.push(mesh);
      }
    }
    stage.lamp.color.set("#c9d8ff");
    stage.lamp.distance = 160;
    stage.lamp.decay = 1;
    stage.lamp.position.set(0, 18, -62);
  }

  update({ t, age }: Moment) {
    const arrive = this.stage.still ? 1 : ease(age / 6);
    for (let i = 0; i < this.clouds.count; i++) {
      const row = i % 3;
      this.clouds.set(
        i,
        -95 + ((i * 37.7 + t * 0.7) % 190),
        15 + row * 4.5 + hash(i) * 5,
        -66 - row * 8 + arrive * 14 - hash(i + 5) * 10,
        17 + hash(i + 1) * 13,
        0.85 * arrive,
        i + t * 0.01,
      );
    }
    this.clouds.commit();
    // One soft strike every eight seconds, fading over a second; none with reduced motion.
    const strike = Math.floor(t / 8);
    const since = (t % 8) - 1;
    const power =
      this.stage.still || age < 3 || since < 0 ? 0 : ease(since / 0.18) * max(0, 1 - since / 1.1);
    for (const b of this.bolts) b.material.opacity = b.userData.n === strike % 3 ? power : 0;
    this.stage.lamp.position.x = -34 + (strike % 3) * 34;
    this.stage.lamp.intensity = power * 260;
  }

  responder({ t, incident }: Moment): Place {
    return {
      x: incident.spot.x + 1.3,
      y: FLOOR,
      z: incident.spot.z + 1.4 - 1.2,
      heading: PI,
      pose: ACTS.callHelp(t * 0.8),
    };
  }
}

class HotelFire extends Danger {
  private readonly fires: Fire[];
  private readonly smoke = this.own(
    new Plume(120, "#6d7174", "#23282b", {
      size: 1.2,
      grow: 5.4,
      rise: 14,
      speed: 0.075,
      alpha: 0.86,
    }),
  );
  private readonly drift = this.own(
    new Particles(60, { kind: "cloud", color: "#8b9093", shade: "#3d4447" }),
  );
  private readonly embers = this.own(
    new Particles(40, { kind: "drop", color: "#ffb25a", glow: true }),
  );

  constructor(stage: Stage) {
    super(stage);
    this.camera = { from: [-18.4, 6.4, -12.6], to: [-26, 1.1, -24.2], fov: 44 };
    this.mark = [-27, 0.1, -24];
    this.things = [{ at: new THREE.Vector3(-26.8, 0.9, -25.6), w: 5, h: 3.4 }];
    const spots = (list: readonly (readonly [number, number, number, number])[]) =>
      list.map(([x, y, z, size]) => ({ x, y, z, size }));
    // The stove first, then the worktops and the hood.
    this.fires = [
      spots([
        [-28.2, 1, -26.2, 1.1],
        [-27.4, 1, -26.2, 1.5],
        [-26.6, 1, -26.2, 1.3],
        [-27, 1, -25.9, 1],
      ]),
      spots([
        [-25.4, 0.9, -26.2, 1.5],
        [-24.2, 0.9, -26.2, 1.3],
        [-29.6, 0.9, -26.2, 1.4],
        [-27.6, 0.1, -25, 1.2],
        [-26, 0.1, -25.2, 1],
      ]),
      spots([
        [-23.8, 0.9, -22, 1.4],
        [-22.6, 0.9, -22, 1.2],
        [-22.8, 0.9, -26.2, 1.6],
        [-28.6, 0.1, -23.8, 1.4],
        [-25.2, 0.1, -23.4, 1.1],
      ]),
    ].map((s) => this.own(new Fire(s)));
    stage.lamp.color.set("#ff8a3a");
    stage.lamp.distance = 22;
    stage.lamp.decay = 1.6;
    stage.lamp.position.set(-26.6, 3, -24.6);
    this.smoke.particles.mesh.position.set(-26.4, 2.2, -25);
    this.group.add(this.smoke.particles.mesh, this.drift.mesh, this.embers.mesh);
    for (const f of this.fires) this.group.add(f.mesh);

    // Blocked exit on one side, green arrows to the main doors on the other.
    cardboard(this.group, (g, m) => this.mesh(g, m), BLOCKED);
    const flat = (color: string, opacity = 1) =>
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide,
      });
    for (const turn of [-1, 1]) {
      const bar = this.mesh(
        new THREE.BoxGeometry(0.12, 2.4, 0.3),
        flat("#d02a1c"),
        -16.7,
        1.6,
        -10,
      );
      bar.rotation.x = (turn * PI) / 4;
      bar.castShadow = false;
    }
    for (const id of ["restaurant", "chambres", "reception", "spa"] as const) {
      const { door } = ZONES[id];
      const out = door.z < 0 ? 1 : -1;
      const way = this.own(
        new Trail(
          [
            { x: door.x, z: door.z - out * 1.6 },
            { x: door.x, z: door.z + out * 3.4 },
          ],
          "#17a35a",
        ),
      );
      way.show(1);
      this.group.add(way.mesh);
    }
    const lawn = this.mesh(
      new THREE.PlaneGeometry(41, 6),
      flat("#1fa463", 0.22),
      -36.5,
      0.06,
      23.8,
    );
    lawn.rotation.x = -PI / 2;
    lawn.castShadow = lawn.receiveShadow = false;
  }

  update({ t, age }: Moment) {
    const { still } = this.stage;
    const spread = still ? 0.7 : min(1, age / 90);
    const power = 0.55 + 0.45 * min(1, age / 12);
    this.fires.forEach((f, i) => {
      const k = i === 0 ? power : ease((age - (i === 1 ? 10 : 35)) / 18);
      f.mesh.visible = k > 0.03;
      f.update(t, k);
    });
    this.stage.lamp.intensity = power * (34 + 5 * sin(t * 1.9) + 3 * sin(t * 3.1));
    this.smoke.update(t, power, 0.8 + spread * 2, { x: 4 + spread * 2, z: 3 + spread * 2 });
    // Smoke rolling into the restaurant, under the ceiling the model does not show.
    for (let i = 0; i < this.drift.count; i++) {
      const u = (t * 0.03 + i / this.drift.count) % 1;
      const reach = spread * 15;
      this.drift.set(
        i,
        -24 + (hash(i) - 0.5) * (4 + 9 * u),
        1.7 + hash(i + 3) * 1.2,
        -19 + u * reach,
        2 + u * 2.4,
        0.5 * spread * min(1, u * 5) * (1 - u),
        i + t * 0.07,
      );
    }
    this.drift.commit();
    for (let i = 0; i < this.embers.count; i++) {
      const p = (t * (0.16 + hash(i) * 0.12) + hash(i + 7)) % 1;
      this.embers.set(
        i,
        -26.8 + (hash(i + 1) - 0.5) * 4 + sin(t * 1.4 + i) * 0.4 + p * 2,
        1.4 + p * 6,
        -25.6 + (hash(i + 2) - 0.5) * 1.6 + p * 1.5,
        0.045 + hash(i + 3) * 0.04,
        still ? 0 : (1 - p) * power,
      );
    }
    this.embers.commit();
  }

  responder({ t }: Moment): Place {
    return { x: -20, y: FLOOR, z: -6, heading: -0.6, pose: ACTS.callHelp(t) };
  }
}

const MAKERS: Record<ScriptedKind, (stage: Stage, spot: Vec) => Danger> = {
  "enfant-eau": (s, p) => new ChildInWater(s, p),
  "nageur-immobile": (s, p) => new LifelessSwimmer(s, p),
  "enfant-seul": (s, p) => new ToddlerAtEdge(s, p),
  "apres-fermeture": (s) => new NightSwim(s),
  bagarre: (s, p) => new Fight(s, p),
  chute: (s, p) => new Fall(s, p),
  course: (s, p) => new Running(s, p),
  attroupement: (s) => new CrowdOnTower(s),
  intrusion: (s) => new Intruder(s),
  fumee: (s) => new KitchenSmoke(s),
  "issue-bloquee": (s) => new BlockedExit(s),
  objet: (s, p) => new LeftBag(s, p),
  "fuite-chlore": (s) => new ChlorineLeak(s),
  "enfant-perdu": (s, p) => new LostChild(s, p),
  malaise: (s, p) => new Collapse(s, p),
  orage: (s) => new Storm(s),
  evacuation: (s) => new HotelFire(s),
};

export function makeDanger(kind: string, stage: Stage, spot: Vec): Danger | null {
  return kind in MAKERS ? MAKERS[kind as ScriptedKind](stage, spot) : null;
}
