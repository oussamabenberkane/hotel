import * as THREE from "three";
import { blend, CLIPS, JOINT_COUNT, pose as makePose, Rig, type ClipName, type Pose } from "./pose";

/**
 * The people of the plan. Bodies come from the Microsoft Rocketbox library (MIT licence, see
 * public/models/ai/CREDITS.md), prepared by scripts/build-ai-people.mjs. Two ways to draw them:
 * `Human` is one detailed person with free body language; `Crowd` draws hundreds in a few calls.
 */
const BASE = "/models/ai/";

const NAMES = [
  "Male_Child_01",
  "Male_Child_02",
  "Female_Child_01",
  "Female_Child_02",
  "Sports_Male_01",
  "Sports_Male_04",
  "Sports_Female_01",
  "Sports_Female_01_guard",
  "Male_Adult_01",
  "Female_Adult_06",
  "Security_Male_01",
  "Medical_Female_01",
  "Chef_Female_01",
] as const;
export type AvatarName = (typeof NAMES)[number];

type Shared = {
  height: number;
  rest: THREE.Vector3[];
  attributes: Record<
    "position" | "normal" | "uv" | "skinIndex" | "skinWeight",
    THREE.BufferAttribute
  >;
  /** Most detailed first. */
  levels: THREE.BufferGeometry[];
};
export type Avatar = Shared & { map: THREE.Texture; mask: THREE.Texture };

async function loadMesh(name: string): Promise<Shared> {
  const response = await fetch(`${BASE}${name}.bin`);
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  const data = await response.arrayBuffer();
  const size = new DataView(data).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size))) as {
    height: number;
    scale: number;
    count: number;
    levels: number[];
    cut: number;
    joints: [number, number, number][];
  };
  let at = 4 + size;
  const take = <T>(
    make: new (b: ArrayBuffer, o: number, n: number) => T,
    n: number,
    bytes: number,
  ) => {
    const out = new make(data, at, n);
    at += Math.ceil((n * bytes) / 4) * 4;
    return out;
  };
  const { count } = head;
  const packed = take(Int16Array, count * 4, 2);
  const position = new Float32Array(count * 3);
  for (let i = 0; i < count; i++)
    for (let k = 0; k < 3; k++) position[i * 3 + k] = packed[i * 4 + k]! / head.scale;
  const normals = take(Int8Array, count * 4, 1);
  const normal = new Float32Array(count * 3);
  for (let i = 0; i < count; i++)
    for (let k = 0; k < 3; k++) normal[i * 3 + k] = normals[i * 4 + k]! / 127;
  const attributes = {
    position: new THREE.BufferAttribute(position, 3),
    normal: new THREE.BufferAttribute(normal, 3),
    uv: new THREE.BufferAttribute(take(Uint16Array, count * 2, 2), 2, true),
    skinIndex: new THREE.BufferAttribute(take(Uint8Array, count * 4, 1), 4),
    skinWeight: new THREE.BufferAttribute(take(Uint8Array, count * 4, 1), 4, true),
  };
  const lists = head.levels.map((n) => take(Uint16Array, n, 2));
  const cut = take(Uint16Array, head.cut, 2);
  const levels = lists.map((list, i) => {
    const index = new Uint16Array(list.length + (i < 2 ? cut.length : 0));
    index.set(list);
    if (i < 2) index.set(cut, list.length);
    const g = new THREE.BufferGeometry();
    for (const [key, a] of Object.entries(attributes)) g.setAttribute(key, a);
    g.setIndex(new THREE.BufferAttribute(index, 1));
    return g;
  });
  return {
    height: head.height,
    rest: head.joints.map((p) => new THREE.Vector3(...p)),
    attributes,
    levels,
  };
}

export type Wardrobe = Record<AvatarName, Avatar>;

export async function loadPeople(anisotropy: number): Promise<Wardrobe> {
  const textures = new THREE.TextureLoader();
  const meshes = new Map<string, Promise<Shared>>();
  const load = async (name: AvatarName): Promise<[AvatarName, Avatar]> => {
    const body = name.replace("_guard", "");
    if (!meshes.has(body)) meshes.set(body, loadMesh(body));
    const [mesh, map, mask] = await Promise.all([
      meshes.get(body)!,
      textures.loadAsync(`${BASE}${name}.webp`),
      textures.loadAsync(`${BASE}${name}_mask.webp`),
    ]);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = anisotropy;
    return [name, { ...mesh, map, mask }];
  };
  return Object.fromEntries(await Promise.all(NAMES.map(load))) as Wardrobe;
}

export function disposePeople(people: Wardrobe) {
  for (const a of Object.values(people)) {
    a.map.dispose();
    a.mask.dispose();
    for (const g of a.levels) g.dispose();
  }
}

// --- dyes -------------------------------------------------------------------------

export type Look = {
  avatar: AvatarName;
  top?: string;
  bottom?: string;
  hair?: string;
  skin?: string;
  scale?: number;
};
/** Everyone on the plan is drawn a little taller than life, so they stay readable from above. */
export const PEOPLE_SCALE = 1.18;

const DYE_FRAGMENT = /* glsl */ `
  #include <map_fragment>
  vec3 dyeMask = texture2D(uMask, vMapUv).rgb;
  diffuseColor.rgb *= mix(vec3(1.0), DYE_TOP * 2.1, dyeMask.r);
  diffuseColor.rgb *= mix(vec3(1.0), DYE_BOTTOM * 2.1, dyeMask.g);
  diffuseColor.rgb *= mix(vec3(1.0), DYE_HAIR * 2.1, dyeMask.b);
  diffuseColor.rgb *= mix(DYE_SKIN, vec3(1.0), max(dyeMask.r, max(dyeMask.g, dyeMask.b)));
`;

function dyed(avatar: Avatar): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: avatar.map,
    roughness: 0.72,
    alphaTest: 0.5,
    envMapIntensity: 0.8,
  });
}

// --- one person ---------------------------------------------------------------------

const IDENTITY = new THREE.Matrix4();

export class Human {
  readonly group = new THREE.Group();
  readonly rig: Rig;
  readonly height: number;
  /** Where the pose is heading; `update` eases towards it. */
  private readonly pose: Pose = makePose();
  private readonly mesh: THREE.SkinnedMesh;
  private readonly bones: THREE.Bone[];
  private readonly dyes: Record<"uTop" | "uBottom" | "uHair" | "uSkin", { value: THREE.Color }>;
  private readonly held: { object: THREE.Object3D; joint: number; offset: THREE.Matrix4 }[] = [];
  private fresh = true;

  constructor(
    private readonly avatar: Avatar,
    look: Look,
  ) {
    const scale = (look.scale ?? 1) * PEOPLE_SCALE;
    this.height = avatar.height * scale;
    this.rig = new Rig(avatar.rest, avatar.height);
    this.dyes = {
      uTop: { value: new THREE.Color(look.top ?? "#ffffff") },
      uBottom: { value: new THREE.Color(look.bottom ?? "#3a4654") },
      uHair: { value: new THREE.Color(look.hair ?? "#2a1c14") },
      uSkin: { value: new THREE.Color(look.skin ?? "#ffffff") },
    };
    const material = dyed(avatar);
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.dyes, { uMask: { value: avatar.mask } });
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform sampler2D uMask;\nuniform vec3 uTop, uBottom, uHair, uSkin;",
        )
        .replace(
          "#include <map_fragment>",
          DYE_FRAGMENT.replace("DYE_TOP", "uTop")
            .replace("DYE_BOTTOM", "uBottom")
            .replace("DYE_HAIR", "uHair")
            .replace("DYE_SKIN", "uSkin"),
        );
    };
    material.customProgramCacheKey = () => "human";
    this.mesh = new THREE.SkinnedMesh(avatar.levels[1], material);
    this.bones = Array.from({ length: JOINT_COUNT }, () => {
      const bone = new THREE.Bone();
      bone.matrixAutoUpdate = bone.matrixWorldAutoUpdate = false;
      return bone;
    });
    this.mesh.bindMode = THREE.DetachedBindMode;
    this.mesh.bind(
      new THREE.Skeleton(
        this.bones,
        this.bones.map(() => new THREE.Matrix4()),
      ),
      IDENTITY,
    );
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 1.7);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.group.add(this.mesh);
    this.group.scale.setScalar(scale);
    this.apply();
  }

  /** 0 is the finest. */
  detail(level: 0 | 1 | 2) {
    this.mesh.geometry = this.avatar.levels[level]!;
  }

  set shadow(on: boolean) {
    this.mesh.castShadow = on;
  }

  /** Moves towards a pose; `ease` is the share covered in one 60th of a second, 1 to jump there. */
  update(to: Pose, dt = 1 / 60, ease = 0.18) {
    blend(this.pose, to, this.fresh ? 1 : 1 - (1 - ease) ** (dt * 60));
    this.fresh = false;
    this.apply();
  }

  private apply() {
    this.rig.solve(this.pose);
    for (let i = 0; i < JOINT_COUNT; i++) this.rig.matrix(i, this.bones[i]!.matrixWorld);
    for (const { object, joint, offset } of this.held) {
      object.matrix.compose(this.rig.position[joint]!, this.rig.rotation[joint]!, object.scale);
      object.matrix.multiply(offset);
    }
  }

  /** Puts an object in a hand (or on the head), at an offset from the joint. */
  hold(object: THREE.Object3D, joint: number, offset = new THREE.Matrix4()) {
    object.matrixAutoUpdate = false;
    this.group.add(object);
    this.held.push({ object, joint, offset });
  }

  /** Takes back an object given with `hold`; the caller disposes of it. */
  release(object: THREE.Object3D) {
    const i = this.held.findIndex((h) => h.object === object);
    if (i >= 0) this.held.splice(i, 1);
    object.removeFromParent();
  }

  /** World position of a joint. */
  joint(i: number, out: THREE.Vector3): THREE.Vector3 {
    return out.copy(this.rig.position[i]!).applyMatrix4(this.group.matrixWorld);
  }

  dispose() {
    this.group.removeFromParent();
    this.mesh.skeleton.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

// --- the crowd ------------------------------------------------------------------------

const FRAMES: Partial<Record<ClipName, number>> = {
  sit: 6,
  sunbathe: 6,
  stand: 10,
  wait: 10,
  float: 10,
};
const CLIP_NAMES = Object.keys(CLIPS) as ClipName[];
const RANGE = {} as Record<ClipName, { start: number; length: number }>;
let TOTAL = 0;
for (const name of CLIP_NAMES) {
  const length = FRAMES[name] ?? 16;
  RANGE[name] = { start: TOTAL, length };
  TOTAL += length;
}

export type Dress = "swim" | "dressed" | "kid";
/** Who can appear where. Swimsuits only by the pools. */
const CAST: Record<Dress, readonly AvatarName[]> = {
  swim: [
    "Sports_Male_01",
    "Sports_Female_01",
    "Sports_Male_01",
    "Sports_Male_04",
    "Female_Adult_06",
  ],
  dressed: ["Male_Adult_01", "Female_Adult_06", "Male_Adult_01", "Sports_Male_04"],
  kid: ["Male_Child_01", "Male_Child_02", "Female_Child_01", "Female_Child_02"],
};
const DYES = [
  "#e4572e",
  "#1d6fa3",
  "#f2b134",
  "#2a9d8f",
  "#e9e4da",
  "#23395b",
  "#d1495b",
  "#6a8f4e",
  "#8fb8cf",
  "#3b3b46",
];
const HAIRS = ["#17100c", "#2a1c14", "#3c281b", "#120e0d", "#5a4030"];
const SKINS = ["#ffffff", "#f1dfd0", "#dcc2ab", "#c3a187"];

const hash = (k: number) => {
  const s = Math.sin(k * 12.9898 + 4.1) * 43758.5453;
  return s - Math.floor(s);
};
export { hash };
const sizeOf = (key: number, dress: Dress) =>
  dress === "kid" ? 0.78 + hash(key + 3) * 0.24 : 0.95 + hash(key + 3) * 0.09;
const linear = (list: readonly string[]) => list.map((c) => new THREE.Color(c).toArray());
const DYE_RGB = linear(DYES);
const HAIR_RGB = linear(HAIRS);
const SKIN_RGB = linear(SKINS);

const PER_AVATAR = 120;
type Batch = {
  mesh: THREE.InstancedMesh;
  frame: THREE.InstancedBufferAttribute;
  dye: THREE.InstancedBufferAttribute[];
  texture: THREE.DataTexture;
};

/** Hundreds of moving people: their clips are baked once in a texture read by the vertex shader. */
export class Crowd {
  private readonly batches = new Map<AvatarName, Batch>();
  private readonly o = new THREE.Object3D();

  constructor(
    private readonly scene: THREE.Scene,
    private readonly people: Wardrobe,
  ) {
    this.o.rotation.order = "YXZ";
  }

  /** Bakes one body per call, so the page never freezes. */
  *prepare() {
    for (const name of new Set(Object.values(CAST).flat())) {
      this.batches.set(name, this.bake(this.people[name]));
      yield name;
    }
  }

  private bake(avatar: Avatar): Batch {
    // Keep only the vertices the light version uses.
    const list = avatar.levels[2]!.index!.array;
    const slot = new Map<number, number>();
    const index = Uint16Array.from(list, (v) => {
      if (!slot.has(v)) slot.set(v, slot.size);
      return slot.get(v)!;
    });
    const used = [...slot.keys()];
    const n = used.length;
    const { position, normal, uv, skinIndex, skinWeight } = avatar.attributes;
    const data = new Uint16Array(n * TOTAL * 2 * 4);
    const rig = new Rig(avatar.rest, avatar.height);
    const joints = Array.from({ length: JOINT_COUNT }, () => new THREE.Matrix4());
    const half = THREE.DataUtils.toHalfFloat;
    for (const name of CLIP_NAMES) {
      const { start, length } = RANGE[name];
      for (let f = 0; f < length; f++) {
        rig.solve(CLIPS[name](f / length));
        joints.forEach((m, i) => rig.matrix(i, m));
        const row = (start + f) * 2 * n * 4;
        for (let i = 0; i < n; i++) {
          const v = used[i]!;
          const x = position.getX(v);
          const y = position.getY(v);
          const z = position.getZ(v);
          const a = normal.getX(v);
          const b = normal.getY(v);
          const c = normal.getZ(v);
          let px = 0,
            py = 0,
            pz = 0,
            nx = 0,
            ny = 0,
            nz = 0;
          for (let k = 0; k < 4; k++) {
            const w = skinWeight.getComponent(v, k);
            if (w === 0) continue;
            const m = joints[skinIndex.getComponent(v, k)]!.elements;
            px += w * (m[0]! * x + m[4]! * y + m[8]! * z + m[12]!);
            py += w * (m[1]! * x + m[5]! * y + m[9]! * z + m[13]!);
            pz += w * (m[2]! * x + m[6]! * y + m[10]! * z + m[14]!);
            nx += w * (m[0]! * a + m[4]! * b + m[8]! * c);
            ny += w * (m[1]! * a + m[5]! * b + m[9]! * c);
            nz += w * (m[2]! * a + m[6]! * b + m[10]! * c);
          }
          const o = row + i * 4;
          data[o] = half(px);
          data[o + 1] = half(py);
          data[o + 2] = half(pz);
          data[o + n * 4] = half(nx);
          data[o + n * 4 + 1] = half(ny);
          data[o + n * 4 + 2] = half(nz);
        }
      }
    }
    const texture = new THREE.DataTexture(
      data,
      n,
      TOTAL * 2,
      THREE.RGBAFormat,
      THREE.HalfFloatType,
    );
    texture.needsUpdate = true;

    const geometry = new THREE.BufferGeometry();
    const pick = (a: THREE.BufferAttribute, size: number) =>
      new THREE.BufferAttribute(
        Float32Array.from({ length: n * size }, (_, i) =>
          a.getComponent(used[Math.floor(i / size)]!, i % size),
        ),
        size,
      );
    geometry.setAttribute("position", pick(position, 3));
    geometry.setAttribute("normal", pick(normal, 3));
    geometry.setAttribute("uv", pick(uv, 2));
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    const instanced = (size: number) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(PER_AVATAR * size), size);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    const frame = instanced(3);
    const dye = [instanced(3), instanced(3), instanced(3), instanced(3)];
    geometry.setAttribute("aFrame", frame);
    ["aTop", "aBottom", "aHair", "aSkin"].forEach((key, i) => geometry.setAttribute(key, dye[i]!));

    const move = (shader: THREE.WebGLProgramParametersWithUniforms) => {
      shader.uniforms.uClips = { value: texture };
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          /* glsl */ `#include <common>
          uniform highp sampler2D uClips;
          attribute vec3 aFrame;
          vec3 clipAt(float row) {
            vec3 a = texelFetch(uClips, ivec2(gl_VertexID, int(aFrame.x) * 2 + int(row)), 0).xyz;
            vec3 b = texelFetch(uClips, ivec2(gl_VertexID, int(aFrame.y) * 2 + int(row)), 0).xyz;
            return mix(a, b, aFrame.z);
          }`,
        )
        .replace("#include <begin_vertex>", "vec3 transformed = clipAt(0.0);")
        .replace("#include <beginnormal_vertex>", "vec3 objectNormal = clipAt(1.0);");
    };
    const material = dyed(avatar);
    material.alphaTest = 0;
    material.onBeforeCompile = (shader) => {
      move(shader);
      shader.uniforms.uMask = { value: avatar.mask };
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute vec3 aTop, aBottom, aHair, aSkin;\nvarying vec3 vTop, vBottom, vHair, vSkin;",
        )
        .replace(
          "vec3 transformed =",
          "vTop = aTop; vBottom = aBottom; vHair = aHair; vSkin = aSkin;\nvec3 transformed =",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform sampler2D uMask;\nvarying vec3 vTop, vBottom, vHair, vSkin;",
        )
        .replace(
          "#include <map_fragment>",
          DYE_FRAGMENT.replace("DYE_TOP", "vTop")
            .replace("DYE_BOTTOM", "vBottom")
            .replace("DYE_HAIR", "vHair")
            .replace("DYE_SKIN", "vSkin"),
        );
    };
    material.customProgramCacheKey = () => "crowd";
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    depth.onBeforeCompile = move;
    depth.customProgramCacheKey = () => "crowd-depth";

    const mesh = new THREE.InstancedMesh(geometry, material, PER_AVATAR);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.customDepthMaterial = depth;
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.count = 0;
    this.scene.add(mesh);
    return { mesh, frame, dye, texture };
  }

  begin() {
    for (const b of this.batches.values()) b.mesh.count = 0;
  }

  /** Height for someone standing in a pool: feet on the bottom, but always the head above water. */
  wading(key: number, dress: Dress, depth: number, water: number): number {
    const cast = CAST[dress];
    const { height } = this.people[cast[Math.floor(hash(key) * cast.length)]!];
    return Math.max(-depth, water - height * sizeOf(key, dress) * PEOPLE_SCALE * 0.78);
  }

  /** The same `key` always gives the same person. */
  place(
    key: number,
    dress: Dress,
    clip: ClipName,
    phase: number,
    x: number,
    y: number,
    z: number,
    heading: number,
  ) {
    const cast = CAST[dress];
    const name = cast[Math.floor(hash(key) * cast.length)]!;
    const batch = this.batches.get(name);
    if (!batch) return;
    const i = batch.mesh.count;
    if (i >= PER_AVATAR) return;
    batch.mesh.count = i + 1;
    const { o } = this;
    const small = sizeOf(key, dress);
    const wide = small * (0.96 + hash(key + 17) * 0.14);
    o.position.set(x, y, z);
    o.rotation.set(0, heading, 0);
    o.scale.set(wide * PEOPLE_SCALE, small * PEOPLE_SCALE, wide * PEOPLE_SCALE);
    o.updateMatrix();
    batch.mesh.setMatrixAt(i, o.matrix);

    const { start, length } = RANGE[clip];
    const f = (phase - Math.floor(phase)) * length;
    const a = Math.floor(f) % length;
    batch.frame.setXYZ(i, start + a, start + ((a + 1) % length), f - Math.floor(f));

    const pick = (list: number[][], k: number) => list[Math.floor(hash(key + k) * list.length)]!;
    const top = pick(DYE_RGB, 31);
    // In the water, sleeves and leggings read as one swim suit.
    const suit = name !== "Sports_Male_04" && dress !== "dressed";
    batch.dye[0]!.set(top, i * 3);
    batch.dye[1]!.set(suit && name !== "Sports_Male_01" ? top : pick(DYE_RGB, 47), i * 3);
    batch.dye[2]!.set(pick(HAIR_RGB, 53), i * 3);
    batch.dye[3]!.set(pick(SKIN_RGB, 61), i * 3);
  }

  end() {
    for (const { mesh, frame, dye } of this.batches.values()) {
      if (mesh.count === 0) continue;
      mesh.instanceMatrix.needsUpdate = true;
      frame.needsUpdate = true;
      for (const d of dye) d.needsUpdate = true;
    }
  }

  dispose() {
    for (const { mesh, texture } of this.batches.values()) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      mesh.customDepthMaterial?.dispose();
      mesh.dispose();
      texture.dispose();
    }
  }
}
