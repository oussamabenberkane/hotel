import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { LiveWorker, Sim } from "@/lib/ai/engine";
import type { Incident } from "@/lib/ai/incidents";
import {
  route,
  ZONE_LIST,
  ZONES,
  type PoolId,
  type Rect,
  type Vec,
  type ZoneId,
} from "@/lib/ai/site-plan";

/**
 * The live view: the hotel and the park as a plaster scale model, drawn with WebGL. It only reads
 * the simulation (lib/ai/engine.ts); every fact it shows also exists as text next to the canvas.
 */

export type ViewSide = "tout" | "hotel" | "parc";
export type Tracked = {
  id: string;
  label: string;
  tone: "alert" | "staff";
  x: number;
  y: number;
  w: number;
  h: number;
};

const C = {
  day: "#dfe9ed",
  night: "#0d2c3b",
  ground: "#eef2f1",
  stone: "#f8f4ec",
  wall: "#ffffff",
  roof: "#f4f7f8",
  floor: "#dde7eb",
  deck: "#f1e9da",
  sand: "#ecdfc4",
  grass: "#cfddcd",
  leaf: "#8fb296",
  navy: "#0a3a52",
  teal: "#0a86ab",
  coral: "#ff5a36",
  amber: "#e0910a",
} as const;

const VIEWS: Record<ViewSide, { target: Vec; half: Vec }> = {
  tout: { target: { x: 0, z: -4 }, half: { x: 61, z: 31 } },
  hotel: { target: { x: -37, z: -4 }, half: { x: 25, z: 25 } },
  parc: { target: { x: 25, z: -2 }, half: { x: 37, z: 28 } },
};

const WATER_VERTEX = /* glsl */ `
  varying vec2 vPos;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPos = world.xz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
/** Moving caustic lines: two drifting cell patterns, the light sits where their edges meet. */
const WATER_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uNight;
  uniform float uScale;
  uniform vec3 uDeep;
  uniform vec3 uLight;
  varying vec2 vPos;
  vec2 cell(vec2 p) {
    return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453);
  }
  float edges(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    float a = 8.0;
    float b = 8.0;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(float(x), float(y));
        vec2 o = 0.5 + 0.42 * sin(uTime * 0.7 + 6.2831 * cell(i + g));
        float d = length(g + o - f);
        if (d < a) { b = a; a = d; } else if (d < b) { b = d; }
      }
    }
    return 1.0 - smoothstep(0.0, 0.22, b - a);
  }
  void main() {
    float light = edges(vPos * uScale) * 0.6 + edges(vPos * uScale * 0.55 + 3.7) * 0.4;
    vec3 color = mix(uDeep, uLight, 0.18 + light * 0.62);
    color = mix(color, color * vec3(0.34, 0.52, 0.66), uNight);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

const MAX_PEOPLE = 460;

type Figure = { root: THREE.Object3D; height: number };
type Prop = {
  group: THREE.Group;
  figures: Figure[];
  update: (t: number, incident: Incident) => void;
};
type WorkerMesh = {
  group: THREE.Group;
  body: THREE.MeshStandardMaterial;
  ring: THREE.MeshBasicMaterial;
  ringMesh: THREE.Mesh;
};

export class SiteScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 1, 500);
  private feed = new THREE.PerspectiveCamera(42, 1, 0.5, 200);
  private controls: OrbitControls;
  private hemi = new THREE.HemisphereLight("#ffffff", "#cfdfe4", 2.1);
  private sun = new THREE.DirectionalLight("#fff4e2", 2.3);
  private water: THREE.ShaderMaterial[] = [];
  private workers = new Map<string, WorkerMesh>();
  private bodies!: THREE.InstancedMesh;
  private heads!: THREE.InstancedMesh;
  private props = new Map<string, Prop>();
  private tints = new Map<ZoneId, THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>();
  private goal: { position: THREE.Vector3; target: THREE.Vector3 } | null = null;
  private nightLevel = 0;
  private stormLevel = 0;
  private width = 1;
  private height = 1;
  private frame = 0;
  private visible = true;
  private observer: IntersectionObserver;
  private readonly still: boolean;
  private readonly dayColor = new THREE.Color(C.day);
  private readonly nightColor = new THREE.Color(C.night);
  private readonly tmp = new THREE.Object3D();
  private readonly v = new THREE.Vector3();

  private selectedWorker: string | null = null;
  private selectedIncident: string | null = null;
  private feedBox: { x: number; y: number; w: number; h: number } | null = null;
  private onTracked: ((boxes: Tracked[]) => void) | null = null;

  constructor(
    private canvas: HTMLCanvasElement,
    private sim: Sim,
    /** Labels placed over the canvas: "zone:…" and "worker:…". */
    private labels: Map<string, HTMLElement>,
  ) {
    this.still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.autoClear = false;
    this.scene.background = this.dayColor.clone();
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.sun.position.set(-38, 62, 34);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.radius = 5;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.05;
    Object.assign(this.sun.shadow.camera, {
      left: -72,
      right: 72,
      top: 48,
      bottom: -48,
      near: 10,
      far: 160,
    });

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableZoom = false; // the page scrolls; the zoom buttons do this job
    this.controls.enablePan = false;
    this.controls.minPolarAngle = 0.25;
    this.controls.maxPolarAngle = 1.15;
    this.controls.enabled = !window.matchMedia("(pointer: coarse)").matches;
    this.controls.addEventListener("start", () => (this.goal = null));

    this.buildGround();
    this.buildHotel();
    this.buildPark();
    this.buildTints();
    this.buildVisitors();
    for (const w of sim.workers) this.addWorker(w);

    this.observer = new IntersectionObserver(
      ([entry]) => (this.visible = entry?.isIntersecting ?? true),
    );
    this.observer.observe(canvas);
    this.resize();
    this.view("tout", true);
    this.frame = requestAnimationFrame(this.tick);
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.controls.dispose();
    this.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.dispose();
    });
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
    this.fly(p, { x: 15, z: 11 }, instant);
  }

  zoom(factor: number) {
    const from = this.goal?.position ?? this.camera.position;
    const target = this.goal?.target ?? this.controls.target;
    const offset = from.clone().sub(target).multiplyScalar(factor);
    offset.setLength(THREE.MathUtils.clamp(offset.length(), 28, 240));
    this.goal = { position: target.clone().add(offset), target: target.clone() };
  }

  private fly(target: Vec, half: Vec, instant: boolean) {
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const distance = Math.max(half.x / (tan * this.camera.aspect), (half.z * 0.86) / tan) * 1.06;
    const to = new THREE.Vector3(target.x, 0, target.z);
    const position = to
      .clone()
      .add(new THREE.Vector3(-0.16, 0.86, 0.62).normalize().multiplyScalar(distance));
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
      const p = this.project(w.x, 1.6, w.z);
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < 24 && (!best || d < best.d)) best = { id: w.def.id, d };
    }
    return best?.id ?? null;
  }

  private project(x: number, y: number, z: number, camera: THREE.Camera = this.camera) {
    this.v.set(x, y, z).project(camera);
    return {
      x: ((this.v.x + 1) / 2) * this.width,
      y: ((1 - this.v.y) / 2) * this.height,
      behind: this.v.z > 1,
    };
  }

  // --- the model ----------------------------------------------------------------

  private box(
    w: number,
    h: number,
    d: number,
    color: string,
    x: number,
    y: number,
    z: number,
    shadow = true,
  ) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color, roughness: 0.95 }),
    );
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    return mesh;
  }

  private slab(r: Rect, color: string, y: number, thick = 0.2) {
    return this.box(
      r.x1 - r.x0,
      thick,
      r.z1 - r.z0,
      color,
      (r.x0 + r.x1) / 2,
      y - thick / 2,
      (r.z0 + r.z1) / 2,
      false,
    );
  }

  private waterMaterial(deep: string, light: string, scale: number) {
    const material = new THREE.ShaderMaterial({
      vertexShader: WATER_VERTEX,
      fragmentShader: WATER_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uNight: { value: 0 },
        uScale: { value: scale },
        uDeep: { value: new THREE.Color(deep) },
        uLight: { value: new THREE.Color(light) },
      },
    });
    this.water.push(material);
    return material;
  }

  private flat(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
  ) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    return mesh;
  }

  /** Low walls with a door gap: a model with its roof off, so you see who is inside. */
  private walls(r: Rect, door: { x: number; z: number }, height = 2.4) {
    const t = 0.45;
    const gap = 1.7;
    const midZ = (r.z0 + r.z1) / 2;
    this.box(t, height, r.z1 - r.z0, C.wall, r.x0, height / 2, midZ);
    this.box(t, height, r.z1 - r.z0, C.wall, r.x1, height / 2, midZ);
    for (const z of [r.z0, r.z1]) {
      if (Math.abs(z - door.z) < 0.6) {
        const left = door.x - gap - r.x0;
        const right = r.x1 - door.x - gap;
        this.box(left, height, t, C.wall, r.x0 + left / 2, height / 2, z);
        this.box(right, height, t, C.wall, r.x1 - right / 2, height / 2, z);
      } else {
        this.box(r.x1 - r.x0 + t, height, t, C.wall, (r.x0 + r.x1) / 2, height / 2, z);
      }
    }
  }

  private trees(points: [number, number, number][]) {
    const crown = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1.5, 1),
      new THREE.MeshStandardMaterial({ color: C.leaf, roughness: 1, flatShading: true }),
      points.length,
    );
    const trunk = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.16, 0.22, 1.6, 6),
      new THREE.MeshStandardMaterial({ color: "#b59b7c", roughness: 1 }),
      points.length,
    );
    points.forEach(([x, z, s], i) => {
      this.tmp.rotation.set(0, i * 1.3, 0);
      this.tmp.position.set(x, 2.3 * s, z);
      this.tmp.scale.setScalar(s);
      this.tmp.updateMatrix();
      crown.setMatrixAt(i, this.tmp.matrix);
      this.tmp.position.set(x, 0.8 * s, z);
      this.tmp.updateMatrix();
      trunk.setMatrixAt(i, this.tmp.matrix);
    });
    crown.castShadow = trunk.castShadow = true;
    this.scene.add(crown, trunk);
  }

  private buildGround() {
    this.slab({ x0: -64, x1: 64, z0: -31, z1: 29 }, C.ground, 0, 1.4);
    this.slab({ x0: -64, x1: 64, z0: -36, z1: -30.5 }, C.sand, -0.15, 1.2);
    this.slab({ x0: -62, x1: 62, z0: -3, z1: 3 }, C.stone, 0.05);
    this.slab({ x0: -12.6, x1: -11.4, z0: 4, z1: 27 }, C.grass, 0.04);
    this.slab({ x0: -58, x1: -15, z0: 20.5, z1: 27 }, C.grass, 0.04);
    this.slab({ x0: 2, x1: 21, z0: 22, z1: 27 }, C.grass, 0.04);
    this.flat(
      new THREE.PlaneGeometry(320, 90),
      this.waterMaterial("#0f6f93", "#5fb9cd", 0.22),
      0,
      -0.75,
      -80,
    );
    this.trees([
      [-61, -20, 1],
      [-61, -10, 0.8],
      [-32.4, -24, 0.8],
      [-32.4, -10, 0.7],
      [-14, -24, 1],
      [-13, -12, 0.85],
      [-55, 23.5, 0.9],
      [-47, 24, 1.05],
      [-38, 23.4, 0.85],
      [-29, 24.2, 1],
      [-20, 23.6, 0.9],
      [-12, 9, 0.75],
      [-12, 16, 0.85],
      [-12, 23, 1],
      [2, 24, 0.9],
      [9, 24.6, 1],
      [17, 24, 0.85],
      [21.6, -24, 0.9],
      [21.6, -12, 0.75],
      [22, 12, 0.8],
      [48, 20, 1],
      [54, 22, 1.1],
      [60, -10, 0.9],
      [60.5, -22, 1],
      [60, 24, 0.9],
    ]);
  }

  private buildHotel() {
    const rooms = ZONES.chambres.rect;
    this.slab(rooms, C.floor, 0.08);
    // Private rooms stay closed: no camera looks inside, so the model does not either.
    for (let i = 0; i < 5; i++) {
      const depth = (rooms.z1 - rooms.z0 - 1) / 5;
      const z = rooms.z0 + 0.5 + depth * (i + 0.5);
      for (const x of [-53.2, -38.8])
        this.box(9.3, 3.1, depth - 0.35, i % 2 ? C.roof : C.wall, x, 1.6, z);
    }
    for (const id of ["restaurant", "cuisine", "reception", "spa", "buanderie"] as const) {
      const zone = ZONES[id];
      this.slab(zone.rect, C.floor, 0.08);
      this.walls(zone.rect, zone.door);
    }
    for (const [x, z] of [
      [-28, -10.8],
      [-20, -10.8],
      [-24, -14.2],
      [-26, -7.6],
      [-22, -7.6],
    ] as const) {
      const table = new THREE.Mesh(
        new THREE.CylinderGeometry(0.9, 0.9, 0.9, 20),
        new THREE.MeshStandardMaterial({ color: "#e9d9bf", roughness: 0.9 }),
      );
      table.position.set(x, 0.5, z);
      table.castShadow = true;
      this.scene.add(table);
    }
    this.box(10, 1.1, 1.3, "#c3d2d9", -25, 0.6, -25.8);
    this.box(8, 1.2, 1.2, "#e9d9bf", -51, 0.65, 14.6);
    this.box(3, 0.8, 1.6, "#c3d2d9", -38, 0.45, 15.4);
    for (const x of [-24, -21.4, -18.8]) this.box(1.8, 1.7, 1.7, "#c3d2d9", x, 0.9, 16.4);
  }

  private pool(id: PoolId, deep: string, light: string) {
    const zone = ZONES[id];
    const r = zone.pool!.rect;
    this.slab(zone.rect, C.deck, 0.1);
    const w = r.x1 - r.x0;
    const d = r.z1 - r.z0;
    const cx = (r.x0 + r.x1) / 2;
    const cz = (r.z0 + r.z1) / 2;
    const rim = 0.45;
    this.box(w + rim * 2, 0.35, rim, C.wall, cx, 0.2, r.z0 - rim / 2, false);
    this.box(w + rim * 2, 0.35, rim, C.wall, cx, 0.2, r.z1 + rim / 2, false);
    this.box(rim, 0.35, d, C.wall, r.x0 - rim / 2, 0.2, cz, false);
    this.box(rim, 0.35, d, C.wall, r.x1 + rim / 2, 0.2, cz, false);
    this.flat(new THREE.PlaneGeometry(w, d), this.waterMaterial(deep, light, 0.55), cx, 0.16, cz);
  }

  private parasols(points: [number, number][]) {
    points.forEach(([x, z], i) => {
      const top = new THREE.Mesh(
        new THREE.ConeGeometry(1.35, 0.6, 8),
        new THREE.MeshStandardMaterial({
          color: i % 3 === 0 ? "#ff8a6e" : "#ffffff",
          roughness: 0.9,
          flatShading: true,
        }),
      );
      top.position.set(x, 2.35, z);
      top.castShadow = true;
      this.scene.add(top);
      this.box(0.1, 2.2, 0.1, "#b8c7ce", x, 1.1, z, false);
      this.box(0.7, 0.25, 1.9, "#ffffff", x + 1, 0.25, z, false);
    });
  }

  private buildPark() {
    const gate = ZONES["accueil-parc"];
    this.slab(gate.rect, C.floor, 0.08);
    this.walls(gate.rect, gate.door);
    this.box(5, 1.1, 1, "#e9d9bf", -5, 0.6, 12.8);

    this.pool("grand-bassin", "#1797b4", "#a6ecf0");
    this.pool("bassin-enfants", "#35b3c4", "#c9f6f2");
    this.pool("toboggans", "#1797b4", "#a6ecf0");
    this.parasols([
      [-7.6, -23],
      [-7.6, -19.8],
      [16.6, -22.6],
      [16.6, -19.4],
      [1, -26.6],
      [6, -26.6],
      [11, -26.6],
    ]);
    this.parasols([
      [5.2, 18.4],
      [18.4, 18.4],
      [18.4, 15.4],
      [25.2, 21],
      [44.6, 21.4],
      [44.6, 8],
    ]);

    // The river: an oval ring around a planted island.
    const river = ZONES.riviere;
    this.slab(river.rect, C.deck, 0.1);
    const ring = (rx: number, rz: number) => {
      const s = new THREE.Shape();
      s.absellipse(0, 0, rx, rz, 0, Math.PI * 2, false, 0);
      return s;
    };
    const rim = ring(8.95, 7.95);
    this.flat(
      new THREE.ShapeGeometry(rim, 48),
      new THREE.MeshStandardMaterial({ color: C.wall }),
      35,
      0.13,
      14.5,
    ).receiveShadow = true;
    this.flat(
      new THREE.ShapeGeometry(ring(8.5, 7.5), 48),
      this.waterMaterial("#1797b4", "#a6ecf0", 0.55),
      35,
      0.17,
      14.5,
    );
    const island = new THREE.Mesh(
      new THREE.CylinderGeometry(4.6, 4.8, 0.5, 40),
      new THREE.MeshStandardMaterial({ color: C.grass, roughness: 1 }),
    );
    island.scale.z = 0.78;
    island.position.set(35, 0.25, 14.5);
    island.receiveShadow = true;
    this.scene.add(island);
    this.trees([
      [33, 13.6, 0.8],
      [36.4, 15.4, 0.95],
      [36, 12.9, 0.6],
    ]);

    // The slide tower and its three slides.
    for (const [x, z] of [
      [47, -24],
      [51, -24],
      [47, -20],
      [51, -20],
    ] as const)
      this.box(0.4, 7, 0.4, "#c3d2d9", x, 3.5, z);
    this.box(5.4, 0.35, 5.4, C.wall, 49, 7, -22);
    this.box(5.4, 0.35, 5.4, C.wall, 49, 3.6, -22);
    const slides: [string, [number, number, number][]][] = [
      [
        "#ff6b4a",
        [
          [46.4, 7, -23.4],
          [42, 6.2, -26],
          [36, 4.8, -26.4],
          [30, 3.2, -25],
          [29.4, 1.6, -21.6],
          [31, 0.5, -18.6],
        ],
      ],
      [
        "#0a86ab",
        [
          [46.4, 6.9, -22],
          [43, 5.8, -21],
          [44, 4.6, -17.6],
          [47.4, 3.4, -16],
          [45.4, 2.1, -13],
          [41.4, 1, -13.6],
          [38.6, 0.5, -14.4],
        ],
      ],
      [
        "#ffffff",
        [
          [46.4, 7, -21],
          [42, 4.6, -20.4],
          [38, 2.2, -19.4],
          [35.6, 0.5, -17.6],
        ],
      ],
    ];
    for (const [color, points] of slides) {
      const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 90, 0.62, 12),
        new THREE.MeshStandardMaterial({ color, roughness: 0.45 }),
      );
      tube.castShadow = true;
      this.scene.add(tube);
    }

    const tech = ZONES.technique;
    this.slab(tech.rect, "#d3dde1", 0.08);
    this.walls(tech.rect, tech.door);
    for (const x of [52, 54.5, 57]) {
      const tank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 0.95, 2.6, 24),
        new THREE.MeshStandardMaterial({ color: x === 57 ? "#ffc46b" : "#9fc6d6", roughness: 0.5 }),
      );
      tank.position.set(x, 1.4, 12.6);
      tank.castShadow = true;
      this.scene.add(tank);
    }
  }

  private buildTints() {
    for (const zone of ZONE_LIST) {
      const r = zone.rect;
      const material = new THREE.MeshBasicMaterial({
        color: C.teal,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(r.x1 - r.x0, r.z1 - r.z0), material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set((r.x0 + r.x1) / 2, 0.42, (r.z0 + r.z1) / 2);
      mesh.visible = false;
      this.scene.add(mesh);
      this.tints.set(zone.id, mesh);
    }
  }

  // --- people --------------------------------------------------------------------

  private figure(color: string, scale = 1): Figure & { body: THREE.MeshStandardMaterial } {
    const root = new THREE.Group();
    const body = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.5, 1.1, 6, 14), body);
    torso.position.y = 1.05;
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 16, 12),
      new THREE.MeshStandardMaterial({ color: "#d9a27f", roughness: 0.8 }),
    );
    head.position.y = 2.35;
    torso.castShadow = head.castShadow = true;
    root.add(torso, head);
    root.scale.setScalar(scale);
    return { root, body, height: 2.8 * scale };
  }

  private addWorker(w: LiveWorker) {
    const f = this.figure(C.navy, 1.05);
    const ring = new THREE.MeshBasicMaterial({ color: C.teal, transparent: true, opacity: 0.9 });
    const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.3, 32), ring);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.46;
    const group = new THREE.Group();
    group.add(f.root, ringMesh);
    group.visible = !w.off;
    this.scene.add(group);
    this.workers.set(w.def.id, { group, body: f.body, ring, ringMesh });
  }

  private buildVisitors() {
    const max = MAX_PEOPLE;
    this.bodies = new THREE.InstancedMesh(
      new THREE.CapsuleGeometry(0.3, 0.7, 4, 8),
      new THREE.MeshStandardMaterial({ roughness: 0.8 }),
      max,
    );
    this.heads = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.28, 10, 8),
      new THREE.MeshStandardMaterial({ roughness: 0.8 }),
      max,
    );
    const swim = ["#f3b562", "#7fb7c9", "#e88c7d", "#f6f1e7", "#9dbd9a", "#5c8fa6"];
    const skin = ["#e6b796", "#c98f6b", "#9a6a4c", "#f0cdb2"];
    const color = new THREE.Color();
    for (let i = 0; i < max; i++) {
      this.bodies.setColorAt(i, color.set(swim[(i * 7) % swim.length]!));
      this.heads.setColorAt(i, color.set(skin[(i * 5) % skin.length]!));
    }
    this.bodies.frustumCulled = this.heads.frustumCulled = false;
    this.bodies.castShadow = true;
    this.scene.add(this.bodies, this.heads);
  }

  private placeVisitor(index: number, x: number, y: number, z: number) {
    if (index >= MAX_PEOPLE) return;
    this.tmp.rotation.set(0, 0, 0);
    this.tmp.scale.setScalar(1);
    this.tmp.position.set(x, y, z);
    this.tmp.updateMatrix();
    this.bodies.setMatrixAt(index, this.tmp.matrix);
    this.tmp.position.y = y + 0.88;
    this.tmp.updateMatrix();
    this.heads.setMatrixAt(index, this.tmp.matrix);
  }

  private moveVisitors(t: number) {
    let n = 0;
    const hash = (k: number) => {
      const s = Math.sin(k * 12.9898) * 43758.5453;
      return s - Math.floor(s);
    };
    for (const id of ["grand-bassin", "bassin-enfants", "toboggans"] as const) {
      const r = ZONES[id].pool!.rect;
      for (let i = 0; i < this.sim.swimmers[id]; i++) {
        const k = i + id.length * 37;
        const u = hash(k) + 0.09 * Math.sin(t * (0.1 + hash(k + 5) * 0.16) + k);
        const v = hash(k + 91) + 0.09 * Math.cos(t * (0.1 + hash(k + 9) * 0.16) + k * 2);
        const x = r.x0 + 0.8 + (r.x1 - r.x0 - 1.6) * THREE.MathUtils.clamp(u, 0, 1);
        const z = r.z0 + 0.8 + (r.z1 - r.z0 - 1.6) * THREE.MathUtils.clamp(v, 0, 1);
        this.placeVisitor(n++, x, -0.28 + 0.06 * Math.sin(t * 2 + k), z);
      }
    }
    for (let i = 0; i < this.sim.swimmers.riviere; i++) {
      const a = t * 0.13 + i * 2.39996;
      const lane = (hash(i + 3) - 0.5) * 2;
      this.placeVisitor(
        n++,
        35 + Math.cos(a) * (6.6 + lane),
        -0.28 + 0.05 * Math.sin(t * 2 + i),
        14.5 + Math.sin(a) * (5.6 + lane),
      );
    }
    for (const g of this.sim.guests) this.placeVisitor(n++, g.x, 0.75, g.z);
    if (!this.sim.night) {
      // Dry visitors: the slide queue, the decks and the promenade.
      for (let i = 0; i < 14; i++)
        this.placeVisitor(n++, 52.6 + (i % 2) * 0.9, 0.75, -8 - i * 0.95 + 0.1 * Math.sin(t + i));
      // Nobody strolls past a building on fire.
      for (let i = 0; i < (this.sim.guests.length > 0 ? 0 : 22); i++) {
        const dir = i % 2 ? 1 : -1;
        const x =
          ((((hash(i + 40) * 110 + dir * t * (0.5 + hash(i) * 0.6)) % 110) + 110) % 110) - 55;
        this.placeVisitor(n++, x, 0.75, (hash(i + 60) - 0.5) * 5);
      }
      for (let i = 0; i < 27; i++) {
        const side = i % 3;
        const x =
          side === 0
            ? -6.4 + hash(i) * 0.9
            : side === 1
              ? 15.9 + hash(i) * 1.4
              : 5.4 + hash(i) * 12;
        const z = side === 2 ? 19 + hash(i + 8) * 0.8 : -24 + hash(i + 8) * 14;
        this.placeVisitor(n++, x, 0.75, z);
      }
    }
    this.bodies.count = this.heads.count = Math.min(n, MAX_PEOPLE);
    this.bodies.instanceMatrix.needsUpdate = true;
    this.heads.instanceMatrix.needsUpdate = true;
  }

  private updateWorkers(t: number) {
    const selected = this.sim.worker(this.selectedWorker ?? "");
    for (const w of this.sim.workers) {
      const mesh = this.workers.get(w.def.id);
      if (!mesh) continue;
      mesh.group.visible = !w.off;
      mesh.group.position.set(
        w.x,
        w.moving && !this.still ? Math.abs(Math.sin(t * 8)) * 0.12 : 0,
        w.z,
      );
      mesh.group.rotation.y = w.heading;
      const alert = w.breach !== null;
      const mission = w.task?.kind === "respond";
      const color = alert ? C.coral : mission ? C.amber : C.teal;
      mesh.ring.color.set(color);
      mesh.body.color.set(alert ? C.coral : C.navy);
      const chosen = w === selected;
      const pulse = this.still ? 0 : Math.sin(t * 5) * 0.18;
      mesh.ringMesh.scale.setScalar(chosen || alert ? 1.5 + pulse : 1);
    }
    const flagged = selected ? [] : this.sim.flaggedZones();
    for (const [id, tint] of this.tints) {
      const zone = ZONES[id];
      if (!selected) {
        tint.visible = flagged.includes(id);
        tint.material.color.set(C.coral);
        tint.material.opacity = 0.3;
        continue;
      }
      const ok = selected.def.allowed.includes(id) || selected.granted.includes(id);
      tint.visible = true;
      tint.material.color.set(ok ? C.teal : C.coral);
      tint.material.opacity = ok ? 0.3 : zone.restricted || selected.breach === id ? 0.36 : 0.14;
    }
  }

  // --- alerts --------------------------------------------------------------------

  private marker(group: THREE.Group) {
    const rings = [0, 1].map(() => {
      const material = new THREE.MeshBasicMaterial({
        color: C.coral,
        transparent: true,
        depthTest: false,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48), material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.5;
      group.add(mesh);
      return { mesh, material };
    });
    return (t: number) =>
      rings.forEach(({ mesh, material }, i) => {
        const p = this.still ? 0.5 : (t * 0.6 + i / 2) % 1;
        mesh.scale.setScalar(1.6 + p * 3.4);
        material.opacity = this.still ? 0.8 : 1 - p;
      });
  }

  /** Dots along a path, given in site coordinates; `show` reveals a share of them. */
  private trail(parent: THREE.Group, points: Vec[], origin: Vec, color: string) {
    const dots: Vec[] = [];
    let carry = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!;
      const b = points[i]!;
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      let d = carry;
      for (; d < length; d += 1.3) {
        dots.push({ x: a.x + ((b.x - a.x) * d) / length, z: a.z + ((b.z - a.z) * d) / length });
      }
      carry = d - length;
    }
    const mesh = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.34, 0.34, 0.1, 14),
      new THREE.MeshBasicMaterial({ color }),
      Math.max(1, dots.length),
    );
    this.tmp.rotation.set(0, 0, 0);
    this.tmp.scale.setScalar(1);
    dots.forEach((p, i) => {
      this.tmp.position.set(p.x - origin.x, 0.55, p.z - origin.z);
      this.tmp.updateMatrix();
      mesh.setMatrixAt(i, this.tmp.matrix);
    });
    mesh.frustumCulled = false;
    mesh.count = 0;
    parent.add(mesh);
    return (share: number) => {
      mesh.count = Math.round(THREE.MathUtils.clamp(share, 0, 1) * dots.length);
    };
  }

  private cloud(parent: THREE.Group, count: number, color: string) {
    return Array.from({ length: count }, (_, n) => {
      const material = new THREE.MeshStandardMaterial({
        color,
        transparent: true,
        opacity: 0,
        roughness: 1,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), material);
      parent.add(mesh);
      return { mesh, material, n };
    });
  }

  private makeProp(incident: Incident): Prop {
    const { kind, spot } = incident;
    const group = new THREE.Group();
    const signal = new THREE.Group();
    group.add(signal);
    const pulse = this.marker(signal);
    let began: number | null = null;
    const figures: Figure[] = [];
    const add = (color: string, scale: number, x: number, z: number, y = 0.1) => {
      const f = this.figure(color, scale);
      f.root.position.set(x, y, z);
      group.add(f.root);
      figures.push(f);
      return f.root;
    };
    let act: (t: number, incident: Incident) => void = () => undefined;

    if (kind === "enfant-eau") {
      const child = add("#ffb02e", 0.62, 0, 0, -0.9);
      act = (t, i) => {
        const safe = i.status === "sur-place";
        child.position.y = safe ? 0.1 : -1.15 + Math.sin(t * 5) * 0.28;
        child.rotation.z = safe ? 0 : Math.sin(t * 9) * 0.3;
        child.position.x = THREE.MathUtils.lerp(child.position.x, safe ? 4.6 : 0, 0.04);
      };
    } else if (kind === "nageur-immobile") {
      const body = add("#e5573f", 0.9, 0, 0, 0.05);
      body.rotation.x = Math.PI / 2;
      act = (t, i) => {
        body.position.y = (i.status === "sur-place" ? 0.45 : 0.12) + Math.sin(t) * 0.05;
      };
    } else if (kind === "enfant-seul") {
      const child = add("#ffb02e", 0.62, 0, 0);
      act = (t, i) => {
        if (i.status !== "sur-place") child.position.x = Math.sin(t * 0.5) * 2;
      };
    } else if (kind === "apres-fermeture") {
      const a = add("#5c8fa6", 0.9, 0, 0, -1.2);
      const b = add("#e88c7d", 0.9, 1.6, -0.9, -1.2);
      act = (t, i) => {
        const out = i.status === "sur-place";
        a.position.y = (out ? 0.1 : -1.2) + Math.sin(t * 2) * 0.08;
        b.position.y = (out ? 0.1 : -1.2) + Math.cos(t * 2) * 0.08;
        group.position.x = i.spot.x - (out ? 4 : 0);
      };
    } else if (kind === "bagarre") {
      const a = add("#c9412a", 1, -0.8, 0);
      const b = add("#2f6f9f", 1, 0.8, 0);
      const crowd = [
        add("#d8c9b0", 0.95, -3, 2),
        add("#9dbd9a", 0.95, 2.8, 2.4),
        add("#d8c9b0", 0.95, 0.4, 3.2),
      ];
      figures.splice(2);
      act = (t, i) => {
        const calm = i.status === "sur-place";
        const hit = calm ? 0 : Math.sin(t * 11);
        a.position.x = THREE.MathUtils.lerp(a.position.x, calm ? -2.6 : -0.75 + hit * 0.35, 0.3);
        b.position.x = THREE.MathUtils.lerp(b.position.x, calm ? 2.6 : 0.75 + hit * 0.35, 0.3);
        a.rotation.z = -hit * 0.25;
        b.rotation.z = -hit * 0.25;
        crowd.forEach((c, k) => (c.rotation.y = t * 0.2 + k));
      };
    } else if (kind === "chute") {
      const body = add("#e5573f", 1, 0, 0, 0.55);
      body.rotation.z = Math.PI / 2;
      act = (_t, i) => {
        const up = i.status === "sur-place";
        body.rotation.z = THREE.MathUtils.lerp(body.rotation.z, up ? 0.35 : Math.PI / 2, 0.03);
        body.position.y = up ? 0.1 : 0.55;
      };
    } else if (kind === "course") {
      const kids = [0, 1, 2].map(() => add("#ffb02e", 0.6, 0, 0));
      act = (t, i) =>
        kids.forEach((k, n) => {
          const calm = i.status === "sur-place";
          k.position.x = calm ? n * 1.1 - 1 : Math.sin(t * 1.4 + n * 0.5) * 4.2;
          k.position.y = calm ? 0.1 : 0.1 + Math.abs(Math.sin(t * 10 + n)) * 0.25;
        });
    } else if (kind === "attroupement") {
      const people = Array.from({ length: 19 }, (_, n) =>
        add(
          ["#f3b562", "#7fb7c9", "#e88c7d", "#9dbd9a"][n % 4]!,
          0.85,
          ((n * 1.7) % 5) - 2.4,
          ((n * 2.3) % 4.4) - 2.2,
        ),
      );
      figures.splice(3);
      act = (t) =>
        people.forEach((p, n) => (p.position.y = 0.1 + Math.max(0, Math.sin(t * 2 + n)) * 0.06));
    } else if (kind === "intrusion") {
      const who = add("#c9412a", 1, 0, 0);
      act = (t) => {
        who.position.x = Math.sin(t * 0.7) * 0.9;
        who.rotation.y = t;
      };
    } else if (kind === "fumee") {
      const puffs = Array.from({ length: 14 }, (_, n) => {
        const material = new THREE.MeshStandardMaterial({
          color: "#5f6d74",
          transparent: true,
          roughness: 1,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), material);
        group.add(mesh);
        return { mesh, material, n };
      });
      const source = new THREE.Group();
      group.add(source);
      figures.push({ root: source, height: 5 });
      act = (t, i) => {
        const strength = i.status === "sur-place" ? 0.35 : 1;
        for (const { mesh, material, n } of puffs) {
          const p = (t * 0.22 + n / puffs.length) % 1;
          mesh.position.set(
            Math.sin(n * 2.4) * (0.4 + p * 1.8),
            0.8 + p * 8,
            Math.cos(n * 1.7) * (0.4 + p * 1.4),
          );
          mesh.scale.setScalar(0.5 + p * 1.9);
          material.opacity = (1 - p) * 0.62 * strength;
        }
      };
    } else if (kind === "issue-bloquee") {
      const boxes = new THREE.Group();
      const card = new THREE.MeshStandardMaterial({ color: "#c79a63", roughness: 1 });
      for (const [x, y, z, s] of [
        [0, 0.7, 0, 1.2],
        [0.2, 0.6, 1.5, 1],
        [-0.1, 1.8, 0.4, 0.9],
      ] as const) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), card);
        m.position.set(x, y, z);
        m.castShadow = true;
        boxes.add(m);
      }
      group.add(boxes);
      figures.push({ root: boxes, height: 2.6 });
      act = (_t, i) => {
        boxes.position.x = THREE.MathUtils.lerp(
          boxes.position.x,
          i.status === "sur-place" ? -4 : 0,
          0.03,
        );
      };
    } else if (kind === "objet") {
      const bag = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.45, 0.45, 4, 10),
        new THREE.MeshStandardMaterial({ color: "#20272b", roughness: 0.6 }),
      );
      bag.position.y = 0.65;
      bag.castShadow = true;
      const holder = new THREE.Group();
      holder.add(bag);
      group.add(holder);
      figures.push({ root: holder, height: 1.4 });
    }
    if (kind === "fuite-chlore") {
      const puffs = this.cloud(group, 26, "#c4cf3f");
      const source = new THREE.Group();
      group.add(source);
      figures.push({ root: source, height: 3 });
      act = (t) => {
        const spread = Math.min(1, age(t) / 40);
        for (const { mesh, material, n } of puffs) {
          const a = n * 2.39996 + t * 0.08;
          const r = Math.sqrt((n + 0.5) / puffs.length) * (1.2 + spread * 6.5);
          mesh.position.set(
            Math.cos(a) * r - spread * 4.5,
            0.9 + (n % 3) * 0.35,
            Math.sin(a) * r * 0.7,
          );
          mesh.scale.set(1.1 + spread, 0.55 + spread * 0.35, 1.1 + spread);
          material.opacity = 0.42;
        }
      };
    } else if (kind === "enfant-perdu") {
      add("#ff7a1a", 0.66, 0, 0);
      const start = { x: -5, z: 9 };
      const pool = { x: 0, z: -6.5 };
      const slides = { x: 42, z: -6.5 };
      const reveal = this.trail(
        group,
        [
          start,
          ...route(start, "grand-bassin", pool),
          ...route(pool, "toboggans", slides),
          ...route(slides, "riviere", spot),
        ],
        spot,
        C.amber,
      );
      act = (t) => {
        const from = this.sim.drill ? (this.sim.drill.marks.repere ?? Infinity) : 0;
        reveal(this.still && from === 0 ? 1 : (age(t) - from + 1) / 5);
      };
    } else if (kind === "malaise") {
      const bed = new THREE.Mesh(
        new THREE.BoxGeometry(1, 0.35, 2.4),
        new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9 }),
      );
      bed.position.y = 0.35;
      group.add(bed);
      const body = add("#e5573f", 0.9, 0, 1, 0.85);
      body.rotation.x = -Math.PI / 2;
      const gate = { x: -5, z: 9 };
      const access = this.trail(
        group,
        [gate, ...route(gate, "grand-bassin", { x: 16.6, z: -13 })],
        spot,
        C.teal,
      );
      let shown = 0;
      act = (_t, i) => {
        if (i.status !== "ouverte") shown = Math.min(1, shown + (this.still ? 1 : 0.012));
        access(shown);
      };
    } else if (kind === "orage") {
      const clouds = this.cloud(group, 9, "#33444f");
      clouds.forEach(({ mesh, n }) => {
        mesh.position.set(-42 + n * 10, 15 + (n % 3) * 2, -42 - (n % 2) * 6);
        mesh.scale.set(9, 3.2, 5);
      });
      const bolt = new THREE.Group();
      const glow = new THREE.MeshBasicMaterial({ color: "#fff3b8" });
      const line: [number, number][] = [
        [0, 14],
        [1.4, 10],
        [0.2, 9],
        [1.8, 5],
        [0.6, 4],
        [1.6, 0],
      ];
      for (let i = 1; i < line.length; i++) {
        const [x0, y0] = line[i - 1]!;
        const [x1, y1] = line[i]!;
        const piece = new THREE.Mesh(
          new THREE.BoxGeometry(0.4, Math.hypot(x1 - x0, y1 - y0), 0.4),
          glow,
        );
        piece.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0);
        piece.rotation.z = Math.atan2(x0 - x1, y0 - y1) * -1;
        bolt.add(piece);
      }
      group.add(bolt);
      act = (t) => {
        for (const { material } of clouds) material.opacity = Math.min(0.92, age(t) / 3);
        // One soft strike every six seconds: never a strobe, and none with reduced motion.
        const cycle = t % 6;
        bolt.visible = !this.still && cycle < 0.22;
        bolt.position.set(-30 + (Math.floor(t / 6) % 4) * 18, 0, -40);
      };
    } else if (kind === "evacuation") {
      const at = (x: number, z: number, y = 0) => new THREE.Vector3(x - spot.x, y, z - spot.z);
      const smoke = this.cloud(group, 44, "#566269");
      const flames = Array.from({ length: 6 }, (_, n) => {
        const flame = new THREE.Mesh(
          new THREE.ConeGeometry(0.55, 1.9, 8),
          new THREE.MeshBasicMaterial({ color: n % 2 ? "#ff8a1f" : "#ffc02e" }),
        );
        flame.position.set((n % 3) * 0.9 - 0.9, 1, Math.floor(n / 3) * 0.8 - 1.4);
        group.add(flame);
        return flame;
      });
      const green = new THREE.MeshBasicMaterial({ color: "#1fa463" });
      for (const id of ["restaurant", "chambres", "reception", "spa"] as const) {
        const { door } = ZONES[id];
        const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2, 3), green);
        arrow.rotation.x = door.z < 0 ? Math.PI / 2 : -Math.PI / 2;
        arrow.position.copy(at(door.x, door.z < 0 ? -2.2 : 2.2, 0.7));
        group.add(arrow);
      }
      const red = new THREE.MeshBasicMaterial({ color: "#d02a1c" });
      for (const turn of [-1, 1]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.4, 0.5), red);
        bar.rotation.x = (turn * Math.PI) / 4;
        bar.position.copy(at(-16.9, -10, 3));
        group.add(bar);
      }
      const lawn = new THREE.Mesh(
        new THREE.PlaneGeometry(41, 6),
        new THREE.MeshBasicMaterial({
          color: "#1fa463",
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
        }),
      );
      lawn.rotation.x = -Math.PI / 2;
      lawn.position.copy(at(-36.5, 23.8, 0.3));
      group.add(lawn);
      const source = new THREE.Group();
      group.add(source);
      figures.push({ root: source, height: 4 });
      act = (t) => {
        const spread = Math.min(1, age(t) / 90);
        flames.forEach((f, n) =>
          f.scale.setScalar(0.8 + (this.still ? 0.2 : Math.sin(t * 9 + n * 2) * 0.22)),
        );
        for (const { mesh, material, n } of smoke) {
          const p = (t * 0.12 + n / smoke.length) % 1;
          const a = n * 2.39996;
          const r = Math.sqrt((n % 11) / 11) * (1 + spread * 7);
          // From the kitchen towards the restaurant, then up through the open roof of the model.
          mesh.position.set(
            Math.cos(a) * r + spread * 2.5,
            1 + p * 9,
            Math.sin(a) * r * 0.8 + spread * 5,
          );
          mesh.scale.setScalar(0.7 + p * 1.7 + spread * 0.6);
          material.opacity = (1 - p) * (0.3 + spread * 0.25);
        }
      };
    }
    /** Seconds since the danger began, on the simulation's own clock during a drill. */
    const age = (t: number) => this.sim.drill?.t ?? t - (began ?? t);

    this.scene.add(group);
    return {
      group,
      figures,
      update: (t, incident) => {
        began ??= t;
        // In a drill the marker appears only once someone (or the AI) has seen the danger.
        signal.visible = this.seen();
        group.position.x = incident.spot.x;
        group.position.z = incident.spot.z;
        pulse(t);
        act(t, incident);
      },
    };
  }

  private seen(): boolean {
    return !this.sim.drill || this.sim.drill.marks.repere !== undefined;
  }

  private updateIncidents(t: number) {
    const open = new Set<string>();
    for (const incident of this.sim.incidents) {
      if (incident.status === "close" || incident.kind === "absence") continue;
      open.add(incident.id);
      let prop = this.props.get(incident.id);
      if (!prop) this.props.set(incident.id, (prop = this.makeProp(incident)));
      const subject =
        incident.kind === "hors-zone" ? this.sim.worker(incident.subjectId ?? "") : undefined;
      prop.update(t, subject ? { ...incident, spot: { x: subject.x, z: subject.z } } : incident);
    }
    for (const [id, prop] of this.props) {
      if (open.has(id)) continue;
      this.scene.remove(prop.group);
      prop.group.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.dispose();
      });
      this.props.delete(id);
    }
  }

  // --- frame ---------------------------------------------------------------------

  private placeLabels() {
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
      el.style.visibility = p.behind ? "hidden" : "visible";
    }
    for (const w of this.sim.workers) {
      const el = this.labels.get(`worker:${w.def.id}`);
      if (!el) continue;
      const p = this.project(w.x, 4.1, w.z);
      el.style.transform = `translate(-50%, -100%) translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
    }
  }

  /** The camera feed of the selected alert, drawn in a corner of the same canvas. */
  private drawFeed() {
    const box = this.feedBox;
    const incident = this.sim.incidents.find((i) => i.id === this.selectedIncident);
    if (!box || !incident) return;
    const subject = this.sim.worker(incident.subjectId ?? "");
    const at =
      incident.kind === "hors-zone" && subject ? { x: subject.x, z: subject.z } : incident.spot;
    this.feed.aspect = box.w / box.h;
    this.feed.position.set(at.x + 7.5, 8.5, at.z + 9.5);
    this.feed.lookAt(at.x, 1, at.z);
    this.feed.updateProjectionMatrix();
    this.feed.updateMatrixWorld();
    const y = this.height - box.y - box.h;
    this.renderer.setScissorTest(true);
    this.renderer.setScissor(box.x, y, box.w, box.h);
    this.renderer.setViewport(box.x, y, box.w, box.h);
    this.renderer.clear();
    this.renderer.render(this.scene, this.feed);
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, this.width, this.height);

    if (!this.onTracked) return;
    const tracked: Tracked[] = [];
    const frame = (
      id: string,
      label: string,
      tone: Tracked["tone"],
      root: THREE.Object3D,
      height: number,
    ) => {
      const c = root.getWorldPosition(new THREE.Vector3());
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      const r = Math.max(0.7, height * 0.32);
      for (const dx of [-r, r])
        for (const dy of [0, height])
          for (const dz of [-r, r]) {
            const v = new THREE.Vector3(c.x + dx, Math.max(0.1, c.y) + dy, c.z + dz).project(
              this.feed,
            );
            const px = ((v.x + 1) / 2) * box.w;
            const py = ((1 - v.y) / 2) * box.h;
            x0 = Math.min(x0, px);
            x1 = Math.max(x1, px);
            y0 = Math.min(y0, py);
            y1 = Math.max(y1, py);
          }
      if (x1 < 4 || y1 < 4 || x0 > box.w - 4 || y0 > box.h - 4) return;
      tracked.push({ id, label, tone, x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
    };
    const prop = this.seen() ? this.props.get(incident.id) : undefined;
    prop?.figures.forEach((f, n) =>
      frame(
        `f${n}`,
        n === 0 && incident.confidence ? `${incident.confidence} %` : "",
        "alert",
        f.root,
        f.height,
      ),
    );
    for (const w of this.sim.workers) {
      const mesh = this.workers.get(w.def.id);
      if (!mesh || w.off || Math.hypot(w.x - at.x, w.z - at.z) > 9) continue;
      frame(w.def.id, w.def.name.split(" ")[0]!, w.breach ? "alert" : "staff", mesh.group, 2.9);
    }
    this.onTracked(tracked);
  }

  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick);
    this.sim.advance(now);
    if (!this.visible || document.hidden) return;
    const t = now / 1000;

    if (this.goal) {
      this.camera.position.lerp(this.goal.position, 0.07);
      this.controls.target.lerp(this.goal.target, 0.07);
      if (this.camera.position.distanceTo(this.goal.position) < 0.05) this.goal = null;
    }
    this.controls.update();

    this.nightLevel += ((this.sim.night ? 1 : 0) - this.nightLevel) * (this.still ? 1 : 0.04);
    const storm = this.sim.incidents.some((i) => i.kind === "orage" && i.status !== "close");
    this.stormLevel += ((storm ? 0.5 : 0) - this.stormLevel) * (this.still ? 1 : 0.02);
    const n = Math.max(this.nightLevel, this.stormLevel);
    this.hemi.intensity = THREE.MathUtils.lerp(2.1, 0.42, n);
    this.sun.intensity = THREE.MathUtils.lerp(2.3, 0.25, n);
    (this.scene.background as THREE.Color).copy(this.dayColor).lerp(this.nightColor, n);
    for (const m of this.water) {
      m.uniforms.uTime!.value = this.still ? 2 : t;
      m.uniforms.uNight!.value = n;
    }

    this.moveVisitors(this.still ? 2 : t);
    this.updateWorkers(t);
    this.updateIncidents(t);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.placeLabels();
    this.drawFeed();
  };
}
