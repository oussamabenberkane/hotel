import * as THREE from "three";

/** Smoke, gas, flames, spray and rain: billboards drawn in one call each. Nothing ever flashes. */

/** Four soft clouds in one texture; red is density, green is the light coming from above. */
let cloud: THREE.DataTexture | null = null;
let users = 0;
function cloudTexture(): THREE.DataTexture {
  users++;
  if (cloud) return cloud;
  const cell = 128;
  const size = cell * 2;
  const value = (x: number, y: number, s: number) => {
    const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const noise = (x: number, y: number, s: number) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = value(ix, iy, s) + (value(ix + 1, iy, s) - value(ix, iy, s)) * ux;
    const b = value(ix, iy + 1, s) + (value(ix + 1, iy + 1, s) - value(ix, iy + 1, s)) * ux;
    return a + (b - a) * uy;
  };
  const fbm = (x: number, y: number, s: number) =>
    noise(x, y, s) * 0.5 +
    noise(x * 2.1, y * 2.1, s + 1) * 0.27 +
    noise(x * 4.3, y * 4.3, s + 2) * 0.15 +
    noise(x * 8.7, y * 8.7, s + 3) * 0.08;
  const density = new Float32Array(size * size);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const s = (i < cell ? 0 : 10) + (j < cell ? 0 : 20);
      const x = ((i % cell) / cell) * 2 - 1;
      const y = ((j % cell) / cell) * 2 - 1;
      const edge = 1 - Math.hypot(x, y) - (fbm(x * 2.4 + 9, y * 2.4 + 9, s) - 0.5) * 0.9;
      const body = 0.45 + fbm(x * 3.2 + 3, y * 3.2 + 3, s + 5) * 1.1;
      const rim = Math.max(0, 1 - Math.hypot(x, y));
      density[j * size + i] =
        Math.max(0, Math.min(1, edge * 1.7)) * Math.min(1, body) * Math.min(1, rim * 5);
    }
  const data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const above = Math.min(size - 1, j + 7);
      const lit = 0.55 + (density[j * size + i]! - density[above * size + i]!) * 1.1;
      const o = (j * size + i) * 4;
      data[o] = density[j * size + i]! * 255;
      data[o + 1] = Math.max(0, Math.min(1, lit)) * 255;
      data[o + 3] = 255;
    }
  cloud = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  cloud.magFilter = THREE.LinearFilter;
  cloud.minFilter = THREE.LinearMipmapLinearFilter;
  cloud.generateMipmaps = true;
  cloud.needsUpdate = true;
  return cloud;
}
function releaseCloud() {
  if (--users > 0) return;
  cloud?.dispose();
  cloud = null;
}

const quad = () => {
  const g = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(1, 1);
  g.index = plane.index;
  g.setAttribute("position", plane.attributes.position!);
  g.setAttribute("uv", plane.attributes.uv!);
  return g;
};

/** Clouds (smoke, gas) or drops (spray, embers), placed one by one on every frame. */
export class Particles {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly spot: THREE.InstancedBufferAttribute;
  private readonly look: THREE.InstancedBufferAttribute;
  private readonly cloudy: boolean;

  constructor(
    readonly count: number,
    options: { kind: "cloud" | "drop"; color: string; shade?: string; glow?: boolean },
  ) {
    this.cloudy = options.kind === "cloud";
    const g = quad();
    this.spot = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
    this.spot.setUsage(THREE.DynamicDrawUsage);
    this.look.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("aSpot", this.spot);
    g.setAttribute("aLook", this.look);
    g.instanceCount = count;
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: options.glow ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: {
        uCloud: { value: this.cloudy ? cloudTexture() : null },
        uColor: { value: new THREE.Color(options.color) },
        uShade: { value: new THREE.Color(options.shade ?? options.color) },
        uLight: { value: 1 },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aSpot;
        attribute vec3 aLook;
        varying vec2 vUv;
        varying float vAlpha;
        void main() {
          float c = cos(aLook.y), s = sin(aLook.y);
          vec2 p = mat2(c, s, -s, c) * position.xy * aSpot.w;
          vec4 view = modelViewMatrix * vec4(aSpot.xyz, 1.0);
          view.xy += p;
          vUv = (uv + vec2(mod(aLook.z, 2.0), floor(aLook.z / 2.0))) * 0.5;
          vAlpha = aLook.x;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: this.cloudy
        ? /* glsl */ `
        uniform sampler2D uCloud;
        uniform vec3 uColor, uShade;
        uniform float uLight;
        varying vec2 vUv;
        varying float vAlpha;
        void main() {
          vec4 t = texture2D(uCloud, vUv);
          gl_FragColor = vec4(mix(uShade, uColor, t.g) * uLight, t.r * vAlpha);
          if (gl_FragColor.a < 0.004) discard;
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
        : /* glsl */ `
        uniform vec3 uColor;
        uniform float uLight;
        varying vec2 vUv;
        varying float vAlpha;
        void main() {
          float d = length(fract(vUv * 2.0) - 0.5) * 2.0;
          gl_FragColor = vec4(uColor * uLight, smoothstep(1.0, 0.35, d) * vAlpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }

  set light(v: number) {
    this.mesh.material.uniforms.uLight!.value = v;
  }

  set(i: number, x: number, y: number, z: number, size: number, alpha: number, turn = 0) {
    this.spot.setXYZW(i, x, y, z, size);
    this.look.setXYZ(i, alpha, turn, i % 4);
  }
  hide(i: number) {
    this.look.setX(i, 0);
  }
  commit() {
    this.spot.needsUpdate = true;
    this.look.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    if (this.cloudy) releaseCloud();
  }
}

/** Water thrown around a moving body. */
export class Spray {
  readonly particles: Particles;
  private readonly seeds: {
    x: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    age: number;
  }[];

  constructor(count = 70) {
    this.particles = new Particles(count, { kind: "drop", color: "#f4fbff" });
    this.seeds = Array.from({ length: count }, (_, i) => ({
      x: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0.5,
      age: 0.5 + (i / count) * 0.7,
    }));
  }

  /** `power` from 0 (calm) to 1; `spread` is how far from the centre drops start. */
  update(dt: number, power: number, spread = 0.7) {
    this.seeds.forEach((s, i) => {
      s.age += dt;
      if (s.age > s.life) {
        if (Math.random() < power * dt * 9) {
          const a = Math.random() * Math.PI * 2;
          const r = spread * (0.5 + Math.random() * 0.5);
          s.x = Math.cos(a) * r;
          s.z = Math.sin(a) * r;
          s.vx = Math.cos(a) * (0.3 + Math.random() * 1.1);
          s.vz = Math.sin(a) * (0.3 + Math.random() * 1.1);
          s.vy = 1.2 + Math.random() * 2.4 * power;
          s.life = 0.45 + Math.random() * 0.35;
          s.age = 0;
        } else {
          this.particles.hide(i);
          return;
        }
      }
      const y = s.vy * s.age - 4.9 * s.age * s.age;
      this.particles.set(
        i,
        s.x + s.vx * s.age,
        Math.max(0, y) + 0.06,
        s.z + s.vz * s.age,
        0.018 + (i % 5) * 0.009,
        0.85 * (1 - s.age / s.life),
      );
    });
    this.particles.commit();
  }

  dispose() {
    this.particles.dispose();
  }
}

/** Flames: upright billboards with rising noise. Their height breathes slowly, without flashes. */
export class Fire {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;

  constructor(spots: readonly { x: number; y: number; z: number; size: number }[]) {
    const g = quad();
    const data = new Float32Array(spots.flatMap((s) => [s.x, s.y, s.z, s.size]));
    g.setAttribute("aSpot", new THREE.InstancedBufferAttribute(data, 4));
    g.instanceCount = spots.length;
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        // Over the wall rather than added to it: flames keep their orange on a white background.
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        uniforms: { uTime: { value: 0 }, uPower: { value: 1 } },
        vertexShader: /* glsl */ `
          attribute vec4 aSpot;
          uniform float uPower;
          varying vec2 vUv;
          varying float vSeed;
          void main() {
            vUv = uv;
            vSeed = aSpot.x * 3.7 + aSpot.z * 1.9;
            vec4 base = modelMatrix * vec4(aSpot.xyz, 1.0);
            vec3 side = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
            vec3 at = base.xyz + side * position.x * aSpot.w * 0.95;
            at.y += uv.y * aSpot.w * 1.7 * uPower;
            gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vUv;
          varying float vSeed;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
          }
          void main() {
            vec2 p = vec2((vUv.x - 0.5) * 2.0, vUv.y);
            float t = uTime * 1.15 + vSeed;
            float n = noise(vec2(p.x * 2.2 + vSeed, p.y * 2.6 - t * 1.6)) * 0.65 + noise(vec2(p.x * 5.0, p.y * 5.5 - t * 2.6)) * 0.35;
            p.x += (n - 0.5) * 0.9 * p.y;
            float body = 1.0 - abs(p.x) / max(0.02, (0.78 - p.y * 0.62));
            float flame = smoothstep(0.0, 0.75, body) * smoothstep(1.0, 0.35, p.y + (n - 0.35) * 0.75) * smoothstep(0.0, 0.08, p.y);
            vec3 color = mix(vec3(0.9, 0.13, 0.01), vec3(1.0, 0.42, 0.03), smoothstep(0.15, 0.6, flame));
            color = mix(color, vec3(1.0, 0.78, 0.26), smoothstep(0.65, 1.0, flame));
            gl_FragColor = vec4(color * 1.25, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            float cover = smoothstep(0.04, 0.5, flame) * 0.94;
            gl_FragColor = vec4(gl_FragColor.rgb * cover, cover);
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }

  update(t: number, power: number) {
    this.mesh.material.uniforms.uTime!.value = t;
    this.mesh.material.uniforms.uPower!.value = power;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** A box of falling rain that covers the whole site. */
export class Rain {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;

  constructor(count: number) {
    const g = quad();
    const seeds = new Float32Array(count * 4);
    for (let i = 0; i < count; i++)
      seeds.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4));
    g.instanceCount = count;
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uPower: { value: 0 },
          uCentre: { value: new THREE.Vector3() },
          uSpan: { value: 60 },
        },
        vertexShader: /* glsl */ `
          attribute vec4 aSeed;
          uniform float uTime, uSpan;
          uniform vec3 uCentre;
          varying float vFade;
          void main() {
            float fall = fract(aSeed.y - uTime * (0.85 + aSeed.w * 0.3));
            float high = uSpan * 0.45;
            vec3 at = uCentre + vec3((aSeed.x - 0.5) * uSpan * 2.0, fall * high, (aSeed.z - 0.5) * uSpan * 1.4);
            at.x -= fall * high * 0.16;
            vec3 down = normalize(vec3(0.16, 1.0, 0.0));
            vec3 side = normalize(cross(down, cameraPosition - at));
            float thick = uSpan * 0.0011;
            at += side * position.x * thick + down * position.y * uSpan * 0.028;
            vFade = 0.55 + 0.45 * aSeed.w;
            gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform float uPower;
          varying float vFade;
          void main() {
            gl_FragColor = vec4(vec3(0.72, 0.8, 0.86), 0.34 * vFade * uPower);
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    this.mesh.visible = false;
  }

  update(t: number, power: number, centre: THREE.Vector3, span: number) {
    this.mesh.visible = power > 0.02;
    const u = this.mesh.material.uniforms;
    u.uTime!.value = t;
    u.uPower!.value = power;
    (u.uCentre!.value as THREE.Vector3).copy(centre).setY(0);
    u.uSpan!.value = span;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
