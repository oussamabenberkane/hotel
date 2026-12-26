import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import type { Guest, LiveWorker, Sim } from "@/lib/ai/engine";
import { SCRIPTED, type Incident, type ScriptedKind } from "@/lib/ai/incidents";
import { POOL_IDS, ZONE_LIST, ZONES, type PoolId, type Vec, type ZoneId } from "@/lib/ai/site-plan";
import { makeDanger, type Danger, type Stage } from "./three/dangers";
import { Rain } from "./three/effects";
import { Lapse } from "./three/lapses";
import {
  Crowd,
  disposePeople,
  hash,
  Human,
  loadPeople,
  type Dress,
  type Look,
  type Wardrobe,
} from "./three/people";
import { BONES, CLIPS, JOINT, JOINT_COUNT, type ClipName, type Pose } from "./three/pose";
import { FLOOR, loadGround, poolAt, POOL_DEPTH, RIVER, Site, TOWER, WATER } from "./three/site";
import { Water } from "./three/water";

/**
 * The live view: the hotel and the park in relief, drawn with WebGL. It only reads the simulation
 * (lib/ai/engine.ts); every fact it shows also exists as text next to the canvas. The model, the
 * people and the staged dangers live in ./three; this class moves them and holds the cameras.
 */

export type ViewSide = "tout" | "hotel" | "parc";
/** What the camera's analysis follows, in CSS pixels of the feed. */
export type Tracked = {
  id: string;
  label: string;
  tone: "alert" | "staff";
  x: number;
  y: number;
  w: number;
  h: number;
  /** Pairs of points, one per bone; absent for objects. */
  bones?: number[];
};

const C = { teal: "#0fa3cf", coral: "#ff5a36", amber: "#f2a516" } as const;

const VIEWS: Record<ViewSide, { target: Vec; half: Vec }> = {
  tout: { target: { x: 0, z: -2 }, half: { x: 60, z: 31 } },
  hotel: { target: { x: -37, z: -3 }, half: { x: 25, z: 25 } },
  parc: { target: { x: 25, z: -2 }, half: { x: 36, z: 27 } },
};

/** Pixel ratio, shadow size and share of frames for the feed; the scene steps down when slow. */
const QUALITY = [
  { ratio: 1.75, shadow: 2048, feed: 1 },
  { ratio: 1.35, shadow: 2048, feed: 2 },
  { ratio: 1, shadow: 1024, feed: 2 },
  { ratio: 0.75, shadow: 1024, feed: 3 },
] as const;

const OUTFITS: Record<string, Look> = {
  "maitre-nageur": { avatar: "Sports_Male_04", top: "#ffc61a", bottom: "#d22a1f" },
  securite: { avatar: "Security_Male_01", top: "#3c4a58", bottom: "#1c2329" },
  technicien: { avatar: "Male_Adult_01", top: "#2b5f8c", bottom: "#24364a" },
  entretien: { avatar: "Male_Adult_01", top: "#4f8f6b", bottom: "#38424a" },
  etage: { avatar: "Medical_Female_01", top: "#7fb3c4", bottom: "#f4f1ea" },
  cuisine: { avatar: "Male_Adult_01", top: "#ffffff", bottom: "#2a2f33" },
  salle: { avatar: "Male_Adult_01", top: "#f4f1ea", bottom: "#22282d" },
  reception: { avatar: "Medical_Female_01", top: "#23395b", bottom: "#23395b" },
  caisse: { avatar: "Male_Adult_01", top: "#1286a8", bottom: "#2c3742" },
  spa: { avatar: "Medical_Female_01", top: "#e6ddcf", bottom: "#e6ddcf" },
  direction: { avatar: "Female_Adult_06", top: "#2d4a66", bottom: "#e9dfcf" },
};
const HERS: Record<string, Look> = {
  "maitre-nageur": { avatar: "Sports_Female_01_guard", top: "#ffc61a", bottom: "#d22a1f" },
  salle: { avatar: "Medical_Female_01", top: "#f4f1ea", bottom: "#22282d" },
};
const WOMEN = ["ines", "karima", "rania"];

/** Which reinforcement this is, from 1; 0 for the usual team. */
const extraNumber = (w: LiveWorker) => (w.extra ? Number(w.def.id.split("-")[1]) : 0);

type Staff = {
  human: Human;
  ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  stride: number;
  x: number;
  z: number;
  /** 0 to 1: how far the person has moved from the simulation's spot to their part in a rescue. */
  part: number;
  /** Steps aside when a danger is staged at their post: share done, and distance. */
  aside: number;
  gap: number;
  /** Things carried by this person only. */
  gear: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[];
};
type Walker = {
  key: number;
  dress: Dress;
  path: Vec[];
  x: number;
  z: number;
  heading: number;
  stride: number;
};
type Running = {
  kind: Incident["kind"];
  /** Every drill numbers its alerts from one: the drill itself tells two of them apart. */
  drill: Sim["drill"];
  danger: Danger | null;
  since: number;
  helped: number | null;
  mark: Marker;
};

const FEED_FRAGMENT = /* glsl */ `
  uniform sampler2D uImage;
  uniform float uTime, uNight;
  uniform vec2 uSize;
  varying vec2 vUv;
  float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime * 3.1) * 43758.5453); }
  void main() {
    // A cheap lens: soft corners, a little colour fringe, sensor noise and faint lines.
    vec2 c = vUv - 0.5;
    float d = dot(c, c);
    vec3 color;
    color.r = texture2D(uImage, vUv + c * d * 0.012).r;
    color.g = texture2D(uImage, vUv).g;
    color.b = texture2D(uImage, vUv - c * d * 0.012).b;
    // The scene arrives in linear light: same tones as the main view, then the camera's own look.
    color = linearToOutputTexel(vec4(toneMapping(color), 1.0)).rgb;
    float grey = dot(color, vec3(0.3, 0.59, 0.11));
    color = mix(color, vec3(grey), 0.3);
    color = mix(color, vec3(grey) * vec3(0.72, 1.0, 0.86) * 1.5, uNight * 0.8);
    color = (color - 0.5) * 1.08 + 0.5;
    color += (grain(floor(vUv * uSize)) - 0.5) * mix(0.055, 0.1, uNight);
    color *= 0.975 + 0.025 * sin(vUv.y * uSize.y * 2.2);
    color *= 1.0 - d * 0.75;
    gl_FragColor = vec4(color, 1.0);
  }
`;

/** Rings on the ground around an alert. */
class Marker {
  readonly group = new THREE.Group();
  private readonly rings: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>[];

  constructor(private readonly still: boolean) {
    this.rings = [0, 1].map(() => {
      const mesh = new THREE.Mesh(
        new THREE.RingGeometry(0.9, 1, 56),
        new THREE.MeshBasicMaterial({
          color: C.coral,
          transparent: true,
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.renderOrder = 9;
      this.group.add(mesh);
      return mesh;
    });
  }

  update(t: number, x: number, y: number, z: number) {
    this.group.position.set(x, y + 0.15, z);
    this.rings.forEach((mesh, i) => {
      const p = this.still ? 0.5 : (t * 0.45 + i / 2) % 1;
      mesh.scale.setScalar(1.1 + p * 1.5);
      mesh.material.opacity = this.still ? 0.8 : (1 - p) * 0.95;
    });
  }

  dispose() {
    this.group.removeFromParent();
    for (const r of this.rings) {
      r.geometry.dispose();
      r.material.dispose();
    }
  }
}

/** Shortest way from one heading to another. */
const turnTo = (from: number, to: number, k: number) =>
  from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

export class SiteScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(30, 1, 1, 900);
  private readonly feed = new THREE.PerspectiveCamera(38, 1, 0.3, 400);
  private readonly controls: OrbitControls;
  private readonly sun = new THREE.DirectionalLight("#fff0d8", 3.4);
  private readonly hemi = new THREE.HemisphereLight("#dcecff", "#b9ab90", 0.55);
  private readonly fog = new THREE.Fog("#c9dbe6", 160, 460);
  private readonly water = new Water();
  private readonly rain: Rain;
  private readonly site: Site;
  private readonly crowd: Crowd;
  private readonly rings: THREE.InstancedMesh;
  private readonly stage: Stage;
  private readonly staff = new Map<string, Staff>();
  private readonly running = new Map<string, Running>();
  /** The staff scene of the simulations page, if one is playing. */
  private lapse: Lapse | null = null;
  private readonly tints = new Map<
    ZoneId,
    THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  >();
  private readonly guests = new WeakMap<
    Guest,
    { x: number; z: number; heading: number; stride: number }
  >();
  private leavers: Walker[] = [];
  private readonly swimmers: Partial<Record<PoolId, number>> = {};
  private readonly screen: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly screenScene = new THREE.Scene();
  private readonly screenCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly image = new THREE.WebGLRenderTarget(4, 4, {
    samples: 4,
    type: THREE.HalfFloatType,
  });
  private goal: { position: THREE.Vector3; target: THREE.Vector3 } | null = null;
  private nightLevel = 0;
  private stormLevel = 0;
  private width = 1;
  private height = 1;
  private frame = 0;
  private frames = 0;
  private visible = true;
  private readonly observer: IntersectionObserver;
  private readonly still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  private quality: number;
  private slow = { time: 0, frames: 0 };
  private last = 0;
  /** Time for movements; it stops with the simulation. */
  private t = 2;
  private readonly v = new THREE.Vector3();
  private readonly o = new THREE.Object3D();
  private readonly dayFog = new THREE.Color("#c9dbe6");
  private readonly nightFog = new THREE.Color("#0b1a28");
  private readonly stormFog = new THREE.Color("#7d8b96");

  private selectedWorker: string | null = null;
  private selectedIncident: string | null = null;
  private feedBox: { x: number; y: number; w: number; h: number } | null = null;
  private onTracked: ((boxes: Tracked[]) => void) | null = null;
  private tracked: Tracked[] = [];

  /** Loads the models, then builds the scene. Returns null when `signal` is aborted meanwhile. */
  static async create(
    canvas: HTMLCanvasElement,
    sim: Sim,
    /** Labels placed over the canvas: "zone:…" and "worker:…". */
    labels: Map<string, HTMLElement>,
    signal: AbortSignal,
  ): Promise<SiteScene | null> {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    try {
      const [sky, people, ground] = await Promise.all([
        new HDRLoader().loadAsync("/models/ai/sky.hdr"),
        loadPeople(anisotropy),
        loadGround(anisotropy),
      ]);
      if (signal.aborted) {
        sky.dispose();
        disposePeople(people);
        renderer.dispose();
        return null;
      }
      const made = new SiteScene(canvas, sim, labels, renderer, sky, people, ground);
      const bodies = made.crowd.prepare();
      while (!bodies.next().done) {
        await new Promise((next) => setTimeout(next));
        if (signal.aborted) {
          made.dispose();
          return null;
        }
      }
      made.start();
      return made;
    } catch (error) {
      renderer.dispose();
      throw error;
    }
  }

  private constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly sim: Sim,
    private readonly labels: Map<string, HTMLElement>,
    renderer: THREE.WebGLRenderer,
    private readonly sky: THREE.DataTexture,
    private readonly people: Wardrobe,
    ground: Awaited<ReturnType<typeof loadGround>>,
  ) {
    this.renderer = renderer;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    this.quality = coarse ? 2 : 0;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.82;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.autoClear = false;

    sky.mapping = THREE.EquirectangularReflectionMapping;
    const { scene } = this;
    scene.background = sky;
    scene.environment = sky;
    scene.fog = this.fog;
    scene.add(this.hemi, this.sun, this.sun.target);
    this.sun.castShadow = true;
    this.sun.shadow.radius = 2.5;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;

    this.site = new Site(ground, this.water);
    scene.add(this.site.group);
    const lamp = new THREE.PointLight("#ffffff", 0, 30);
    const beam = new THREE.SpotLight("#fff3d6", 0, 14, 0.42, 0.55, 1.2);
    scene.add(lamp, beam, beam.target);
    this.stage = { people, water: this.water, sim, still: this.still, lamp, beam };

    this.crowd = new Crowd(scene, people);
    this.rain = new Rain(coarse ? 900 : 2600);
    scene.add(this.rain.mesh);
    this.rings = new THREE.InstancedMesh(
      new THREE.TorusGeometry(0.52, 0.16, 10, 28),
      new THREE.MeshStandardMaterial({ roughness: 0.35 }),
      24,
    );
    const color = new THREE.Color();
    for (let i = 0; i < 24; i++)
      this.rings.setColorAt(i, color.set(["#ffcf33", "#ff6b4a", "#ffffff", "#2aa7c9"][i % 4]!));
    this.rings.castShadow = true;
    this.rings.frustumCulled = false;
    scene.add(this.rings);
    this.buildTints();
    for (const w of sim.workers) this.addWorker(w);

    this.screen = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        depthTest: false,
        uniforms: {
          uImage: { value: this.image.texture },
          uTime: { value: 0 },
          uNight: { value: 0 },
          uSize: { value: new THREE.Vector2(1, 1) },
        },
        vertexShader:
          "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
        fragmentShader: FEED_FRAGMENT,
      }),
    );
    this.screen.frustumCulled = false;
    this.screenScene.add(this.screen);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableZoom = false; // the page scrolls; the zoom buttons do this job
    this.controls.enablePan = false;
    this.controls.minPolarAngle = 0.2;
    this.controls.maxPolarAngle = 1.36;
    this.controls.enabled = !coarse;
    this.controls.addEventListener("start", () => (this.goal = null));
    this.observer = new IntersectionObserver(
      ([entry]) => (this.visible = entry?.isIntersecting ?? true),
    );
  }

  private start() {
    this.observer.observe(this.canvas);
    this.setQuality(this.quality);
    this.view("tout", true);
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.controls.dispose();
    for (const r of this.running.values()) {
      r.danger?.dispose();
      r.mark.dispose();
    }
    this.lapse?.dispose();
    for (const id of [...this.staff.keys()]) this.dropWorker(id);
    for (const t of this.tints.values()) {
      t.geometry.dispose();
      t.material.dispose();
    }
    this.crowd.dispose();
    this.rings.geometry.dispose();
    (this.rings.material as THREE.Material).dispose();
    this.rings.dispose();
    this.rain.dispose();
    this.site.dispose();
    this.water.dispose();
    this.screen.geometry.dispose();
    this.screen.material.dispose();
    this.image.dispose();
    this.sun.shadow.map?.dispose();
    this.sky.dispose();
    disposePeople(this.people);
    this.renderer.dispose();
  }

  setSelection(workerId: string | null, incidentId: string | null) {
    this.selectedWorker = workerId;
    this.selectedIncident = incidentId;
  }

  /** Where the camera feed is drawn, in CSS pixels from the canvas's top left corner. */
  setFeed(
    box: { x: number; y: number; w: number; h: number } | null,
    onTracked: ((boxes: Tracked[]) => void) | null,
  ) {
    this.feedBox = box;
    this.onTracked = onTracked;
  }

  // --- camera -----------------------------------------------------------------

  private setQuality(level: number) {
    this.quality = level;
    const q = QUALITY[level]!;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, q.ratio));
    if (this.sun.shadow.mapSize.x !== q.shadow) {
      this.sun.shadow.mapSize.set(q.shadow, q.shadow);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.resize();
  }

  /** Steps the quality down when the last seconds were slow; never up again, to avoid flicker. */
  private watchSpeed(ms: number) {
    if (ms > 250) return; // a hidden tab or a pause, not a slow computer
    this.slow.time += ms;
    if (++this.slow.frames < 80) return;
    const mean = this.slow.time / this.slow.frames;
    this.slow = { time: 0, frames: 0 };
    if (mean > 27 && this.quality < QUALITY.length - 1) this.setQuality(this.quality + 1);
  }

  resize() {
    const box = this.canvas.parentElement!.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return;
    this.width = box.width;
    this.height = box.height;
    this.renderer.setSize(box.width, box.height, false);
    this.camera.aspect = box.width / box.height;
    this.camera.updateProjectionMatrix();
  }

  view(side: ViewSide, instant = false) {
    const { target, half } = VIEWS[side];
    this.fly(target, half, instant);
  }

  focus(p: Vec, instant = false) {
    this.fly(p, { x: 12, z: 8.5 }, instant, true);
  }

  zoom(factor: number) {
    const from = this.goal?.position ?? this.camera.position;
    const target = this.goal?.target ?? this.controls.target;
    const offset = from.clone().sub(target).multiplyScalar(factor);
    offset.setLength(THREE.MathUtils.clamp(offset.length(), 14, 320));
    this.goal = { position: target.clone().add(offset), target: target.clone() };
  }

  private fly(target: Vec, half: Vec, instant: boolean, close = false) {
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const distance = Math.max(half.x / (tan * this.camera.aspect), (half.z * 0.84) / tan) * 1.06;
    const to = new THREE.Vector3(target.x, 0, target.z);
    const way = close ? new THREE.Vector3(-0.3, 0.6, 0.72) : new THREE.Vector3(-0.14, 0.8, 0.66);
    const position = to.clone().add(way.normalize().multiplyScalar(distance));
    if (instant || this.still) {
      this.camera.position.copy(position);
      this.controls.target.copy(to);
      this.goal = null;
    } else {
      this.goal = { position, target: to };
    }
  }

  /** The employee under the pointer, if any. */
  pick(x: number, y: number): string | null {
    let best: { id: string; d: number } | null = null;
    for (const w of this.sim.workers) {
      if (w.off) continue;
      const p = this.project(w.x, 1.1, w.z);
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < 24 && (!best || d < best.d)) best = { id: w.def.id, d };
    }
    return best?.id ?? null;
  }

  private project(x: number, y: number, z: number) {
    this.v.set(x, y, z).project(this.camera);
    return {
      x: ((this.v.x + 1) / 2) * this.width,
      y: ((1 - this.v.y) / 2) * this.height,
      behind: this.v.z > 1,
    };
  }

  // --- zones and staff -------------------------------------------------------------

  private buildTints() {
    for (const zone of ZONE_LIST) {
      const r = zone.rect;
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(r.x1 - r.x0, r.z1 - r.z0),
        new THREE.MeshBasicMaterial({
          color: C.teal,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set((r.x0 + r.x1) / 2, 0.2, (r.z0 + r.z1) / 2);
      mesh.renderOrder = 3;
      mesh.visible = false;
      this.scene.add(mesh);
      this.tints.set(zone.id, mesh);
    }
  }

  private addWorker(w: LiveWorker) {
    const nth = extraNumber(w);
    const hers = WOMEN.includes(w.def.id) || (nth > 0 && nth % 2 === 0);
    const base = (hers ? HERS[w.def.job] : undefined) ?? OUTFITS[w.def.job]!;
    const k = w.def.id.length + w.def.id.charCodeAt(0) + nth * 7;
    const gear: Staff["gear"] = [];
    const look = { ...base, hair: hash(k) > 0.5 ? "#17100c" : "#2a1c14" };
    const human = new Human(this.people[look.avatar], look);
    if (w.def.job === "maitre-nageur") {
      // The red rescue buoy that says "lifeguard" from afar.
      const buoy = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.075, 0.5, 4, 12),
        new THREE.MeshStandardMaterial({ color: "#e2231a", roughness: 0.45 }),
      );
      buoy.castShadow = true;
      gear.push(buoy);
      human.hold(
        buoy,
        JOINT.chest,
        new THREE.Matrix4().makeRotationZ(0.75).setPosition(0.02, 0.02, -0.2),
      );
    }
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.8, 36),
      new THREE.MeshBasicMaterial({
        color: C.teal,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.renderOrder = 4;
    this.scene.add(human.group, ring);
    this.staff.set(w.def.id, {
      human,
      ring,
      stride: hash(k),
      x: w.x,
      z: w.z,
      part: 0,
      aside: 0,
      gap: 0,
      gear,
    });
  }

  private dropWorker(id: string) {
    const s = this.staff.get(id);
    if (!s) return;
    s.human.dispose();
    for (const mesh of [s.ring, ...s.gear]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.staff.delete(id);
  }

  /** The staffing test adds and removes people; a staff scene starts and ends. */
  private syncTeam() {
    const { sim, staff } = this;
    for (const w of sim.workers) if (!staff.has(w.def.id)) this.addWorker(w);
    if (staff.size > sim.workers.length)
      for (const id of [...staff.keys()]) if (!sim.worker(id)) this.dropWorker(id);
    if (this.lapse && this.lapse.gap !== sim.gap) {
      this.lapse.dispose();
      this.lapse = null;
    }
    const subject = sim.gap && staff.get(sim.gap.workerId);
    if (sim.gap && subject && !this.lapse) {
      this.lapse = new Lapse(sim.gap, subject.human, this.people);
      this.scene.add(this.lapse.group);
    }
  }

  private nearDanger(w: Vec): Vec | undefined {
    if (!this.sim.drill) return undefined;
    return this.sim.incidents.find(
      (i) =>
        i.status !== "close" &&
        i.kind in SCRIPTED &&
        Math.abs(i.spot.x - w.x) < 1.6 &&
        Math.abs(i.spot.z - w.z) < 3.2,
    )?.spot;
  }

  private updateStaff(t: number, dt: number) {
    this.syncTeam();
    const lapse = this.lapse?.update(t, dt, this.lapse.gap) ?? null;
    const selected = this.sim.worker(this.selectedWorker ?? "");
    for (const w of this.sim.workers) {
      const s = this.staff.get(w.def.id);
      if (!s) continue;
      const { human, ring } = s;
      human.group.visible = ring.visible = !w.off;
      if (w.off) continue;
      const k = hash(w.def.id.charCodeAt(0) + w.def.id.charCodeAt(1) + extraNumber(w) * 13);
      const moved = Math.hypot(w.x - s.x, w.z - s.z);
      s.x = w.x;
      s.z = w.z;

      const pool = poolAt(w);
      let x = w.x;
      let z = w.z;
      let y = pool ? -Math.min(POOL_DEPTH[pool], human.height * 0.72) : FLOOR;
      let heading = w.heading;
      let to: Pose;
      if (w.moving && moved < 3) {
        const fast = w.speed > 3.6;
        s.stride += moved / (fast ? 3.4 : 1.75);
        to = pool ? CLIPS.wade(t * 0.6) : fast ? CLIPS.run(s.stride) : CLIPS.walk(s.stride);
      } else to = k > 0.5 ? CLIPS.stand(t * 0.12 + k) : CLIPS.wait(t * 0.09 + k);

      // On the spot, the employee plays their part of the rescue.
      const task = w.task?.kind === "respond" ? this.running.get(w.task.incidentId) : undefined;
      const incident = w.task?.kind === "respond" ? this.incident(w.task.incidentId) : undefined;
      const role =
        task?.danger?.responder && task.helped !== null && incident
          ? task.danger.responder(this.moment(task, incident, t, dt))
          : w.def.id === this.sim.gap?.workerId && !w.moving
            ? lapse
            : null;
      s.part += ((role ? 1 : 0) - s.part) * (role ? 1 - 0.9 ** (dt * 60) : 0.1);
      if (role) {
        const settle = Math.max(s.part, 0.02);
        x += (role.x - x) * settle;
        z += (role.z - z) * settle;
        y += (role.y - y) * settle;
        heading = turnTo(human.group.rotation.y, role.heading, 0.14);
        to = role.pose;
      } else {
        // Someone at their post never stands right beside a danger they have not noticed.
        const close = w.moving || task ? undefined : this.nearDanger(w);
        s.aside += ((close ? 1 : 0) - s.aside) * (dt ? 1 - 0.94 ** (dt * 60) : 1);
        if (close) s.gap = (w.z < close.z ? -1 : 1) * 3.2 + close.z - w.z;
        z += s.gap * s.aside;
        heading = turnTo(human.group.rotation.y, heading, 0.2);
      }
      human.group.position.set(x, y, z);
      human.group.rotation.y = heading;
      human.update(to, dt || 1 / 60, w.moving ? 0.35 : 0.12);

      const alert = w.breach !== null || this.sim.strays(w);
      ring.material.color.set(alert ? C.coral : w.task?.kind === "respond" ? C.amber : C.teal);
      const pulse = this.still ? 0 : Math.sin(t * 4) * 0.12;
      ring.scale.setScalar(w === selected || alert ? 1.6 + pulse : 1);
      ring.position.set(x, pool ? WATER + 0.06 : FLOOR + 0.05, z);
    }
    const flagged = selected ? [] : this.sim.flaggedZones();
    for (const [id, tint] of this.tints) {
      if (!selected) {
        tint.visible = flagged.includes(id);
        tint.material.color.set(C.coral);
        tint.material.opacity = 0.26;
        continue;
      }
      const ok = selected.def.allowed.includes(id) || selected.granted.includes(id);
      tint.visible = true;
      tint.material.color.set(ok ? C.teal : C.coral);
      tint.material.opacity = ok
        ? 0.34
        : ZONES[id].restricted || selected.breach === id
          ? 0.38
          : 0.16;
    }
  }

  // --- visitors ------------------------------------------------------------------------

  /** A pool being emptied: the swimmers who get out walk away instead of vanishing. */
  private followExits() {
    const closing = new Set(
      this.sim.incidents
        .filter((i) => i.kind in SCRIPTED && i.status !== "close" && i.status !== "ouverte")
        .flatMap((i) => SCRIPTED[i.kind as ScriptedKind].clears ?? []),
    );
    for (const id of POOL_IDS) {
      const now = this.sim.swimmers[id];
      const before = this.swimmers[id] ?? now;
      this.swimmers[id] = now;
      if (now >= before || !closing.has(id) || this.still) continue;
      const zone = ZONES[id];
      const { rect } = zone.pool!;
      for (let n = now; n < before && this.leavers.length < 110; n++) {
        const key = n + id.length * 37;
        const east = hash(key + 2) > 0.5;
        const x = east ? rect.x1 + 1.1 : rect.x0 - 1.1;
        const z = rect.z0 + 1 + hash(key + 4) * (rect.z1 - rect.z0 - 2);
        this.leavers.push({
          key,
          dress: this.dressIn(id, key),
          x,
          z,
          heading: 0,
          stride: hash(key),
          path: [
            { x, z: zone.lane + (hash(key + 6) - 0.5) },
            { x: zone.door.x + (hash(key + 7) - 0.5) * 1.6, z: zone.lane },
            { x: zone.door.x + (hash(key + 7) - 0.5) * 1.6, z: (hash(key + 8) - 0.5) * 4 },
            { x: -5 + (hash(key + 9) - 0.5) * 2, z: (hash(key + 8) - 0.5) * 4 },
            { x: -14 - hash(key + 9) * 30, z: (hash(key + 8) - 0.5) * 4 },
          ],
        });
      }
    }
  }

  private dressIn(id: PoolId, key: number): Dress {
    const kids = id === "bassin-enfants" ? 0.72 : id === "toboggans" ? 0.4 : 0.14;
    return hash(key + 77) < kids ? "kid" : "swim";
  }

  private moveVisitors(t: number, dt: number) {
    const { crowd, sim } = this;
    crowd.begin();
    // Nobody swims through the person in trouble.
    const keepOff = sim.incidents
      .filter((i) => i.status !== "close" && i.kind in SCRIPTED && poolAt(i.spot))
      .map((i) => i.spot);
    const aside = (p: Vec) => {
      for (const c of keepOff) {
        const dx = p.x - c.x;
        const dz = p.z - c.z;
        const d = Math.hypot(dx, dz) || 0.01;
        if (d < 2.4) {
          p.x = c.x + (dx / d) * (2.4 + d * 0.2);
          p.z = c.z + (dz / d) * (2.4 + d * 0.2);
        }
      }
      return p;
    };
    let floats = 0;
    for (const id of ["grand-bassin", "bassin-enfants", "toboggans"] as const) {
      const r = ZONES[id].pool!.rect;
      const spot = (k: number, at: number, edge: number) => {
        const u = hash(k) + 0.09 * Math.sin(at * (0.1 + hash(k + 5) * 0.16) + k);
        const v = hash(k + 91) + 0.09 * Math.cos(at * (0.1 + hash(k + 9) * 0.16) + k * 2);
        return aside({
          x: r.x0 + edge + (r.x1 - r.x0 - edge * 2) * THREE.MathUtils.clamp(u, 0, 1),
          z: r.z0 + edge + (r.z1 - r.z0 - edge * 2) * THREE.MathUtils.clamp(v, 0, 1),
        });
      };
      for (let i = 0; i < sim.swimmers[id]; i++) {
        const k = i + id.length * 37;
        const dress = this.dressIn(id, k);
        const mood = hash(k + 2);
        const swims = id === "grand-bassin" && dress === "swim" && mood < 0.4;
        // A swimmer takes more room than someone standing.
        const p = spot(k, t, swims ? 1.9 : 0.8);
        const ahead = spot(k, t + 0.4, swims ? 1.9 : 0.8);
        const shallow = id === "bassin-enfants" && mood < 0.5;
        const clip: ClipName = swims
          ? "breast"
          : shallow
            ? mood < 0.2
              ? "talk"
              : mood < 0.34
                ? "stand"
                : "walk"
            : mood > (dress === "kid" ? 0.5 : 0.86)
              ? "splash"
              : "wade";
        const y = swims ? WATER : crowd.wading(k, dress, POOL_DEPTH[id], WATER);
        const heading = swims
          ? Math.atan2(ahead.x - p.x, ahead.z - p.z)
          : hash(k + 6) * 6.28 + 0.4 * Math.sin(t * 0.3 + k);
        crowd.place(
          k,
          dress,
          clip,
          t * (swims ? 0.55 : clip === "splash" ? 0.8 : 0.3) + hash(k),
          p.x,
          y,
          p.z,
          heading,
        );
      }
    }
    for (let i = 0; i < sim.swimmers.riviere; i++) {
      const a = t * 0.09 + i * 2.39996;
      const lane = (hash(i + 3) - 0.5) * 2;
      const p = aside({
        x: RIVER.x + Math.cos(a) * (6.6 + lane),
        z: RIVER.z + Math.sin(a) * (5.6 + lane),
      });
      const heading = Math.atan2(-Math.sin(a) * 6.6, Math.cos(a) * 5.6);
      const key = i + 400;
      const dress: Dress = hash(key + 77) < 0.3 ? "kid" : "swim";
      if (i % 2 === 0 && floats < 24) {
        const bob = 0.03 * Math.sin(t * 1.4 + i);
        this.o.position.set(p.x, WATER + 0.07 + bob, p.z);
        this.o.rotation.set(-Math.PI / 2, 0, a);
        this.o.scale.set(1, 1, 0.85);
        this.o.updateMatrix();
        this.rings.setMatrixAt(floats++, this.o.matrix);
        crowd.place(
          key,
          dress,
          "float",
          t * 0.2 + hash(i),
          p.x,
          WATER + 0.26 + bob,
          p.z,
          heading + Math.PI,
        );
      } else {
        const y = crowd.wading(key, dress, POOL_DEPTH.riviere, WATER);
        crowd.place(
          key,
          dress,
          "wade",
          t * 0.3 + hash(i),
          p.x,
          y,
          p.z,
          heading + 0.6 * Math.sin(i),
        );
      }
    }
    this.rings.count = floats;
    this.rings.instanceMatrix.needsUpdate = true;

    for (const g of sim.guests) this.placeGuest(g, t);
    this.leavers = this.leavers.filter((w) => {
      let step = 1.7 * dt * Math.max(1, sim.speed);
      w.stride += step / 1.9;
      while (step > 0 && w.path.length > 0) {
        const next = w.path[0]!;
        const d = Math.hypot(next.x - w.x, next.z - w.z);
        if (d > 0.05) w.heading = Math.atan2(next.x - w.x, next.z - w.z);
        if (d <= step) {
          w.x = next.x;
          w.z = next.z;
          w.path.shift();
        } else {
          w.x += ((next.x - w.x) / d) * step;
          w.z += ((next.z - w.z) / d) * step;
        }
        step -= d;
      }
      crowd.place(w.key, w.dress, "walk", w.stride, w.x, FLOOR, w.z, w.heading);
      return w.path.length > 0;
    });
    if (!sim.night) this.placeDryVisitors(t);
    crowd.end();
  }

  private placeGuest(g: Guest, t: number) {
    const key = Math.round(g.speed * 9973);
    let m = this.guests.get(g);
    if (!m)
      this.guests.set(g, (m = { x: g.x, z: g.z, heading: hash(key) * 6.28, stride: hash(key) }));
    const dx = g.x - m.x;
    const dz = g.z - m.z;
    const moved = Math.hypot(dx, dz);
    if (moved > 0.002) {
      m.heading = turnTo(m.heading, Math.atan2(dx, dz), 0.3);
      m.stride += moved / 2.1;
    }
    m.x = g.x;
    m.z = g.z;
    const clip: ClipName =
      moved > 0.002
        ? g.state === "dedans"
          ? "flee"
          : "walk"
        : hash(key + 1) > 0.5
          ? "talk"
          : "wait";
    const phase = moved > 0.002 ? m.stride : t * 0.15 + hash(key);
    const dress: Dress = hash(key + 5) < 0.18 ? "kid" : "dressed";
    this.crowd.place(key, dress, clip, phase, g.x, FLOOR, g.z, m.heading);
  }

  /** On the slides, in the queue, on the sunbeds and along the promenade. */
  private placeDryVisitors(t: number) {
    const { crowd, sim, site } = this;
    // In a storm the decks empty together with the pools.
    const share = Math.min(1, sim.swimmers["grand-bassin"] / 45);
    const riders = sim.swimmers.toboggans > 4 ? 4 : 0;
    for (let i = 0; i < riders; i++) {
      const curve = site.slides[i % site.slides.length]!;
      const u = (t * 0.085 + i * 0.29) % 1;
      if (u > 0.97) continue;
      const at = curve.getPointAt(u);
      const way = curve.getTangentAt(u);
      crowd.place(
        700 + i,
        i % 2 ? "swim" : "kid",
        "float",
        t * 0.3 + i,
        at.x,
        at.y + 0.02,
        at.z,
        Math.atan2(way.x, way.z),
      );
    }
    const stairs = TOWER.z + TOWER.half + 9;
    for (let i = 0; i < Math.round(14 * share); i++) {
      const z = stairs + 1.4 - i * 0.74;
      const y = Math.max(FLOOR, ((stairs - 0.2 - z) / 8.84) * TOWER.y);
      crowd.place(
        520 + i,
        hash(i + 9) < 0.45 ? "kid" : "swim",
        i % 3 ? "stand" : "wait",
        t * 0.14 + hash(i),
        TOWER.x + TOWER.half - 0.8 + (i % 2 ? 0.26 : -0.26),
        y,
        z,
        Math.PI,
      );
    }
    site.sunbeds.forEach((b, i) => {
      if (hash(i + 11) > 0.62 * share) return;
      crowd.place(
        560 + i,
        "swim",
        "sunbathe",
        t * 0.1 + hash(i),
        b.x + Math.sin(b.turn) * -0.12,
        0,
        b.z + Math.cos(b.turn) * -0.12,
        b.turn,
      );
    });
    // Nobody strolls past a building on fire.
    const strollers = sim.guests.length > 0 ? 0 : 24;
    for (let i = 0; i < strollers; i++) {
      const dir = i % 2 ? 1 : -1;
      const pace = 0.75 + hash(i) * 0.5;
      const pair = i % 4 === 3 ? i - 2 : i; // some walk two by two
      const way = pair % 2 ? 1 : -1;
      const speed = pair === i ? pace : 0.75 + hash(pair) * 0.5;
      const x = ((((hash(pair + 40) * 110 + way * t * speed) % 110) + 110) % 110) - 55;
      const z = (hash(pair + 60) - 0.5) * 5 + (pair === i ? 0 : 0.75);
      const kid = pair !== i && hash(i) > 0.5;
      crowd.place(
        600 + i,
        kid ? "kid" : x > 2 && hash(i + 3) > 0.6 ? "swim" : "dressed",
        "walk",
        (t * speed) / (kid ? 1.45 : 1.75) + hash(i),
        x,
        0.04,
        z,
        (pair === i ? dir : way) > 0 ? Math.PI / 2 : -Math.PI / 2,
      );
    }
    for (let i = 0; i < Math.round(12 * share); i++) {
      const pair = Math.floor(i / 2);
      const spots = [
        [3.2, -6.4],
        [-6.4, -15.2],
        [26.2, -7],
        [33, -6.2],
        [18.6, 7.4],
        [30, 5.4],
      ] as const;
      const [px, pz] = spots[pair]!;
      const a = pair * 1.7;
      const s = i % 2 ? 1 : -1;
      crowd.place(
        660 + i,
        i % 5 === 4 ? "kid" : "swim",
        i % 2 ? "talk" : "stand",
        t * 0.2 + hash(i),
        px + Math.cos(a) * 0.55 * s,
        FLOOR,
        pz + Math.sin(a) * 0.55 * s,
        Math.atan2(-Math.cos(a) * s, -Math.sin(a) * s),
      );
    }
  }

  // --- alerts --------------------------------------------------------------------

  private incident(id: string | null) {
    return this.sim.incidents.find((i) => i.id === id);
  }

  /** The analysis follows its subject from the first clue; without it, once someone has noticed. */
  private followed(): boolean {
    return this.sim.drill?.ai === true || this.seen();
  }

  private seen(): boolean {
    return !this.sim.drill || this.sim.drill.marks.repere !== undefined;
  }

  private moment(r: Running, incident: Incident, t: number, dt: number) {
    // In the live view the danger is already there when the alert is raised.
    const age = this.sim.drill ? this.sim.drill.t : 12 + (t - r.since);
    return { t, dt, age, help: r.helped === null ? 0 : Math.max(0.001, t - r.helped), incident };
  }

  private updateIncidents(t: number, dt: number) {
    const open = new Set<string>();
    for (const incident of this.sim.incidents) {
      if (incident.status === "close" || incident.kind === "absence") continue;
      open.add(incident.id);
      let r = this.running.get(incident.id);
      if (r && (r.kind !== incident.kind || r.drill !== this.sim.drill)) {
        this.drop(incident.id, r);
        r = undefined;
      }
      if (!r) {
        const danger = makeDanger(incident.kind, this.stage, incident.spot);
        r = {
          kind: incident.kind,
          drill: this.sim.drill,
          danger,
          since: t,
          helped: null,
          mark: new Marker(this.still),
        };
        if (danger) this.scene.add(danger.group);
        this.scene.add(r.mark.group);
        this.running.set(incident.id, r);
      }
      if (incident.status === "sur-place") r.helped ??= this.still ? t - 20 : t;
      r.danger?.update(this.moment(r, incident, t, dt));
      const subject =
        incident.kind === "hors-zone" || this.sim.gap
          ? this.sim.worker(incident.subjectId ?? "")
          : undefined;
      // In a drill the marker appears only once someone (or the AI) has seen the danger.
      r.mark.group.visible = this.seen() && !this.sim.gap?.outcome;
      const [x, y, z] = subject
        ? [subject.x, 0, subject.z]
        : (r.danger?.mark ?? [incident.spot.x, 0, incident.spot.z]);
      r.mark.update(t, x, y, z);
    }
    for (const [id, r] of this.running) {
      if (!open.has(id)) this.drop(id, r);
    }
  }

  private drop(id: string, r: Running) {
    r.danger?.dispose();
    r.mark.dispose();
    this.running.delete(id);
    if (this.running.size === 0) this.leavers = [];
  }

  // --- frame ---------------------------------------------------------------------

  private placeLabels() {
    // The camera image covers its corner of the plan: no label shows through it.
    const box = this.incident(this.selectedIncident) ? this.feedBox : null;
    const covered = (p: { x: number; y: number }) =>
      box !== null &&
      p.x > box.x - 40 &&
      p.x < box.x + box.w + 40 &&
      p.y > box.y - 12 &&
      p.y < box.y + box.h + 44;
    for (const zone of ZONE_LIST) {
      const el = this.labels.get(`zone:${zone.id}`);
      if (!el) continue;
      const north = zone.door.z < 0;
      const p = this.project(
        (zone.rect.x0 + zone.rect.x1) / 2,
        north ? 3.2 : 0.4,
        north ? zone.rect.z0 : zone.rect.z1 + 1,
      );
      el.style.transform = `translate(-50%, -50%) translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
      el.style.visibility = p.behind || covered(p) ? "hidden" : "visible";
    }
    for (const [id, s] of this.staff) {
      const el = this.labels.get(`worker:${id}`);
      if (!el) continue;
      const at = s.human.group.position;
      const p = this.project(at.x, Math.max(0, at.y) + s.human.height + 0.35, at.z);
      el.style.transform = `translate(-50%, -100%) translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
      el.style.visibility = p.behind || covered(p) ? "hidden" : "visible";
    }
  }

  /** The camera feed of the selected alert, drawn in a corner of the same canvas. */
  private drawFeed(t: number) {
    const box = this.feedBox;
    const incident = this.incident(this.selectedIncident);
    if (!box || !incident || box.w < 2) return;
    const danger = this.running.get(incident.id)?.danger;
    const subject = this.sim.worker(incident.subjectId ?? "");
    const { feed, renderer, image } = this;
    const at =
      incident.kind === "hors-zone" && subject ? { x: subject.x, z: subject.z } : incident.spot;
    const {
      from,
      to,
      fov = 38,
    } = danger?.camera ??
      this.lapse?.camera ?? {
        from: [at.x + 4.6, 4.8, at.z + 5.6] as const,
        to: [at.x, 0.8, at.z] as const,
      };
    if (this.frames % QUALITY[this.quality]!.feed === 0) {
      feed.fov = fov;
      feed.aspect = box.w / box.h;
      feed.position.set(...from);
      // A hanging camera trembles very slightly.
      const sway = this.still ? 0 : 0.012;
      feed.lookAt(to[0] + Math.sin(t * 0.7) * sway, to[1] + Math.cos(t * 0.9) * sway, to[2]);
      feed.updateProjectionMatrix();
      feed.updateMatrixWorld();
      const ratio = renderer.getPixelRatio();
      const w = Math.round(box.w * ratio);
      const h = Math.round(box.h * ratio);
      if (image.width !== w || image.height !== h) image.setSize(w, h);
      const { near, far } = this.fog;
      this.fog.near = 60;
      this.fog.far = 300;
      // The rings are signs for the plan, not something a camera would see.
      const signs = [...this.running.values()].map((r) => r.mark.group);
      const shown = signs.map((g) => g.visible);
      for (const g of signs) g.visible = false;
      renderer.setRenderTarget(image);
      renderer.clear();
      renderer.render(this.scene, feed);
      renderer.setRenderTarget(null);
      signs.forEach((g, i) => (g.visible = shown[i]!));
      this.fog.near = near;
      this.fog.far = far;
      this.track(incident, danger ?? null, at, box);
    }
    const y = this.height - box.y - box.h;
    const u = this.screen.material.uniforms;
    u.uTime!.value = this.still ? 0 : Math.floor(t * 14) % 97;
    u.uNight!.value = this.nightLevel;
    (u.uSize!.value as THREE.Vector2).set(box.w, box.h);
    renderer.setScissorTest(true);
    renderer.setScissor(box.x, y, box.w, box.h);
    renderer.setViewport(box.x, y, box.w, box.h);
    renderer.render(this.screenScene, this.screenCamera);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, this.width, this.height);
  }

  /** Frames and skeletons, from the real position of every joint. */
  private track(incident: Incident, danger: Danger | null, at: Vec, box: { w: number; h: number }) {
    if (!this.onTracked) return;
    const tracked: Tracked[] = (this.tracked = []);
    const points = new Float32Array(JOINT_COUNT * 2);
    const place = (v: THREE.Vector3) => {
      v.project(this.feed);
      return [((v.x + 1) / 2) * box.w, ((1 - v.y) / 2) * box.h] as const;
    };
    const push = (
      t: Omit<Tracked, "x" | "y" | "w" | "h">,
      x0: number,
      y0: number,
      x1: number,
      y1: number,
    ) => {
      if (x1 < 6 || y1 < 6 || x0 > box.w - 6 || y0 > box.h - 6) return;
      tracked.push({ ...t, x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
    };
    const person = (id: string, label: string, tone: Tracked["tone"], human: Human) => {
      human.group.updateWorldMatrix(true, false);
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      for (let i = 0; i < JOINT_COUNT; i++) {
        const [x, y] = place(human.joint(i, this.v));
        points[i * 2] = x;
        points[i * 2 + 1] = y;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
      const pad = 3 + Math.max(x1 - x0, y1 - y0) * 0.09;
      const bones = BONES.flatMap(([a, b]) => [
        points[a * 2]!,
        points[a * 2 + 1]!,
        points[b * 2]!,
        points[b * 2 + 1]!,
      ]);
      push({ id, label, tone, bones }, x0 - pad, y0 - pad, x1 + pad, y1 + pad * 0.7);
    };
    if (danger && this.followed()) {
      danger.subjects.forEach((h, n) => person(`s${n}`, "", "alert", h));
      danger.things.forEach((thing, n) => {
        const half = thing.w / 2;
        let x0 = Infinity;
        let y0 = Infinity;
        let x1 = -Infinity;
        let y1 = -Infinity;
        for (const dx of [-half, half])
          for (const dy of [0, thing.h])
            for (const dz of [-half, half]) {
              const [x, y] = place(this.v.copy(thing.at).add(this.o.position.set(dx, dy, dz)));
              x0 = Math.min(x0, x);
              x1 = Math.max(x1, x);
              y0 = Math.min(y0, y);
              y1 = Math.max(y1, y);
            }
        push({ id: `t${n}`, label: "", tone: "alert" }, x0, y0, x1, y1);
      });
    }
    for (const w of this.sim.workers) {
      const s = this.staff.get(w.def.id);
      if (!s || w.off) continue;
      const p = s.human.group.position;
      if (Math.hypot(p.x - at.x, p.z - at.z) > 11) continue;
      const alert = w.breach !== null || this.sim.strays(w);
      if (alert || w.task?.kind === "respond")
        person(w.def.id, w.def.name.split(" ")[0]!, alert ? "alert" : "staff", s.human);
    }
    this.onTracked(tracked);
  }

  private light() {
    const { nightLevel: n, stormLevel: s, scene, sun } = this;
    const target = this.controls.target;
    const reach = THREE.MathUtils.clamp(this.camera.position.distanceTo(target) * 0.62, 17, 82);
    // The shadow map covers only what the camera looks at, so shadows stay sharp up close.
    const far = Math.hypot(target.x, target.z) < 90 ? target : this.v.set(0, 0, 0);
    sun.target.position.set(far.x, 0, far.z);
    sun.position.set(far.x - 46, 74, far.z + 40);
    const c = sun.shadow.camera;
    if (Math.abs(c.right - reach) > 0.5) {
      c.left = -reach;
      c.right = reach;
      c.top = reach * 0.8;
      c.bottom = -reach * 0.8;
      c.near = 10;
      c.far = 190;
      c.updateProjectionMatrix();
    }
    const dim = (day: number, storm: number, night: number) =>
      THREE.MathUtils.lerp(THREE.MathUtils.lerp(day, storm, s), night, n);
    sun.intensity = dim(3.4, 0.35, 0.22);
    sun.color.set(n > 0.5 ? "#9fb8e8" : "#fff0d8");
    this.hemi.intensity = dim(0.55, 0.7, 0.16);
    scene.environmentIntensity = dim(0.62, 0.42, 0.07);
    scene.backgroundIntensity = dim(0.95, 0.3, 0.03);
    this.fog.color.copy(this.dayFog).lerp(this.stormFog, s).lerp(this.nightFog, n);
    const distance = this.camera.position.distanceTo(target);
    this.fog.near = distance * 1.3;
    this.fog.far = distance * 1.3 + dim(420, 230, 300);
    this.site.mood(Math.max(n, s * 0.3), s);
    this.water.shared.uNight.value = n;
    this.water.shared.uRain.value = this.still ? 0 : s;
  }

  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick);
    this.sim.advance(now);
    const ms = now - this.last;
    this.last = now;
    if (!this.visible || document.hidden) return;
    this.watchSpeed(ms);
    this.frames++;
    const real = Math.min(ms / 1000, 0.1);
    const dt = this.sim.speed === 0 || this.still ? 0 : real;
    this.t += dt;
    const { t } = this;

    if (this.goal) {
      const k = 1 - 0.93 ** (real * 60);
      this.camera.position.lerp(this.goal.position, k);
      this.controls.target.lerp(this.goal.target, k);
      if (this.camera.position.distanceTo(this.goal.position) < 0.05) this.goal = null;
    }
    this.controls.update();

    const follow = this.still ? 1 : 1 - 0.97 ** (real * 60);
    this.nightLevel += ((this.sim.night ? 1 : 0) - this.nightLevel) * follow;
    const storm = this.sim.incidents.some((i) => i.kind === "orage" && i.status !== "close");
    this.stormLevel += ((storm ? 1 : 0) - this.stormLevel) * follow * 0.6;
    this.light();
    this.water.shared.uTime.value = t;
    this.rain.update(
      t,
      this.still ? 0 : this.stormLevel,
      this.controls.target,
      THREE.MathUtils.clamp(this.camera.position.distanceTo(this.controls.target) * 0.55, 18, 70),
    );

    this.updateIncidents(t, dt);
    this.followExits();
    this.moveVisitors(t, dt);
    this.updateStaff(t, dt);
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.placeLabels();
    this.drawFeed(t);
  };
}
