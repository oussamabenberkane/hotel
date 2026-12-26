import * as THREE from "three";

/**
 * Pools and sea. The surface is a standard material (so the sun, the sky and the shadows act on it)
 * with moving waves, rings around whoever disturbs it, and rain. Below it, a tiled basin with
 * caustics and the light of the pool lamps at night. No extra render pass.
 */
const MAX_RINGS = 10;

/** Waves that repeat without a seam: height in alpha, slope in red and green. */
function waveTexture(): THREE.DataTexture {
  const size = 256;
  const waves = Array.from({ length: 46 }, (_, i) => {
    const angle = i * 2.39996;
    const k = 2 + (i % 23) * 0.75;
    const x = Math.round(Math.cos(angle) * k);
    const y = Math.round(Math.sin(angle) * k);
    return { x, y, phase: i * 4.7, height: 1 / Math.max(1.5, Math.hypot(x, y)) ** 1.35 };
  });
  const data = new Uint8Array(size * size * 4);
  const slopes = new Float32Array(size * size * 3);
  let top = 0;
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      let h = 0;
      let dx = 0;
      let dy = 0;
      for (const w of waves) {
        const a = ((w.x * i + w.y * j) / size) * Math.PI * 2 + w.phase;
        h += Math.sin(a) * w.height;
        dx += Math.cos(a) * w.x * w.height;
        dy += Math.cos(a) * w.y * w.height;
      }
      const o = (j * size + i) * 3;
      slopes.set([dx, dy, h], o);
      top = Math.max(top, Math.abs(dx), Math.abs(dy));
    }
  for (let i = 0; i < size * size; i++) {
    data[i * 4] = 127.5 + (slopes[i * 3]! / top) * 127;
    data[i * 4 + 1] = 127.5 + (slopes[i * 3 + 1]! / top) * 127;
    data[i * 4 + 2] = 255;
    data[i * 4 + 3] = 127.5 + Math.max(-1, Math.min(1, slopes[i * 3 + 2]! / 2)) * 127;
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

const COMMON = /* glsl */ `
  uniform sampler2D uWaves;
  uniform float uTime, uNight, uRain;
  varying vec3 vSpot;
  vec2 slopeAt(vec2 p, float scale, float speed) {
    vec2 a = texture2D(uWaves, p * scale + vec2(0.021, 0.013) * uTime * speed).xy - 0.498;
    vec2 b = texture2D(uWaves, p.yx * scale * 1.73 + vec2(-0.017, 0.024) * uTime * speed).yx - 0.498;
    vec2 c = texture2D(uWaves, p * scale * 3.9 - vec2(0.03, 0.041) * uTime * speed).xy - 0.498;
    return a + b * 0.8 + c * 0.35;
  }
`;

const SPOT_VERTEX = (shader: THREE.WebGLProgramParametersWithUniforms) => {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vSpot;")
    .replace(
      "#include <fog_vertex>",
      "#include <fog_vertex>\nvSpot = (modelMatrix * vec4(transformed, 1.0)).xyz;",
    );
};

export class Water {
  readonly shared = {
    uWaves: { value: waveTexture() },
    uTime: { value: 0 },
    uNight: { value: 0 },
    uRain: { value: 0 },
    /** x, z, start time, strength. */
    uRings: { value: Array.from({ length: MAX_RINGS }, () => new THREE.Vector4(0, 0, -99, 0)) },
  };
  private next = 0;
  private readonly materials: THREE.Material[] = [];

  /** Drops a ring in the water: something moved there. */
  ring(x: number, z: number, strength = 1) {
    this.shared.uRings.value[this.next]!.set(x, z, this.shared.uTime.value, strength);
    this.next = (this.next + 1) % MAX_RINGS;
  }

  surface(options: { color: string; clear: number; scale: number; chop: number; sea?: boolean }) {
    const material = new THREE.MeshStandardMaterial({
      color: options.color,
      roughness: options.sea ? 0.16 : 0.06,
      metalness: 0,
      transparent: !options.sea,
      envMapIntensity: options.sea ? 0.85 : 1.15,
    });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.shared, {
        uScale: { value: options.scale },
        uChop: { value: options.chop },
        uClear: { value: options.clear },
      });
      SPOT_VERTEX(shader);
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          /* glsl */ `#include <common>
          ${COMMON}
          uniform float uScale, uChop, uClear;
          uniform vec4 uRings[${MAX_RINGS}];
          float foam = 0.0;
          vec2 slope = vec2(0.0);`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          /* glsl */ `
          slope = slopeAt(vSpot.xz, uScale, ${options.sea ? "0.6" : "1.6"}) * uChop;
          ${
            options.sea
              ? /* glsl */ `
          float shore = vSpot.z + 34.2 + 0.7 * sin(vSpot.x * 0.21) + 0.9 * sin(uTime * 0.45 + vSpot.x * 0.07);
          float surf = texture2D(uWaves, vSpot.xz * 0.09 + vec2(0.0, uTime * 0.02)).a;
          foam = smoothstep(-2.6, 0.4, shore) * smoothstep(0.42, 0.62, surf + 0.12);
          float caps = texture2D(uWaves, vSpot.xz * 0.031 - vec2(uTime * 0.006, 0.0)).a * surf;
          foam += smoothstep(0.5, 0.72, caps) * 0.16;`
              : /* glsl */ `
          for (int i = 0; i < ${MAX_RINGS}; i++) {
            vec2 d = vSpot.xz - uRings[i].xy;
            float age = uTime - uRings[i].z;
            float r = length(d);
            if (age > 3.0 || r > 5.5) continue;
            float front = r - age * 1.7;
            float power = uRings[i].w * exp(-age * 1.3) * smoothstep(0.75, 0.0, abs(front));
            slope += normalize(d + 1e-4) * sin(front * 13.0) * power * 0.85;
            float froth = texture2D(uWaves, vSpot.xz * 0.6 + uTime * 0.03).a;
            foam += uRings[i].w * exp(-age * 1.9) * smoothstep(1.1, 0.1, r) * smoothstep(0.4, 0.62, froth) * 0.55;
          }
          if (uRain > 0.01) {
            vec2 cell = floor(vSpot.xz * 1.8);
            vec2 at = fract(vSpot.xz * 1.8) - 0.5;
            float seed = fract(sin(dot(cell, vec2(12.9, 78.2))) * 43758.5);
            float beat = fract(uTime * 1.1 + seed);
            float drop = length(at + (seed - 0.5) * 0.4) - beat * 0.45;
            slope += normalize(at + 1e-4) * sin(drop * 46.0) * smoothstep(0.09, 0.0, abs(drop)) * (1.0 - beat) * uRain;
          }`
          }
          normal = normalize((viewMatrix * vec4(normalize(vec3(-slope.x, 1.0, -slope.y)), 0.0)).xyz);`,
        )
        .replace(
          "#include <opaque_fragment>",
          /* glsl */ `
          foam = clamp(foam, 0.0, 1.0);
          float facing = saturate(dot(normal, normalize(vViewPosition)));
          float mirror = pow(1.0 - facing, 4.0);
          vec3 froth3 = mix(vec3(0.92, 0.97, 0.98), vec3(0.16, 0.24, 0.3), uNight);
          outgoingLight = mix(outgoingLight, froth3, foam * 0.85);
          float shine = dot(reflectedLight.directSpecular, vec3(0.4));
          diffuseColor.a = ${options.sea ? "1.0" : "clamp(mix(uClear, 0.95, mirror) + shine + foam * 0.8, 0.0, 1.0)"};
          #include <opaque_fragment>`,
        );
    };
    material.customProgramCacheKey = () => (options.sea ? "sea" : "pool");
    this.materials.push(material);
    return material;
  }

  /** The tiled bottom and walls, seen through the surface. */
  basin(depth: number, light: string, deep: string) {
    const material = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        ...this.shared,
        uDepth: { value: depth },
        uLight: { value: new THREE.Color(light) },
        uDeep: { value: new THREE.Color(deep) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vSpot;
        varying vec3 vFace;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          vSpot = world.xyz;
          vFace = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: /* glsl */ `
        #include <common>
        ${COMMON}
        uniform float uDepth;
        uniform vec3 uLight, uDeep;
        varying vec3 vFace;
        float caustics(vec2 uv) {
          vec2 p = mod(uv * TAU2, TAU2) - 250.0;
          vec2 i = p;
          float c = 1.0;
          for (int n = 0; n < 4; n++) {
            float t = uTime * 0.55 * (1.0 - 3.5 / float(n + 1));
            i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
            c += 1.0 / length(vec2(p.x / (sin(i.x + t) / 0.005), p.y / (cos(i.y + t) / 0.005)));
          }
          c = 1.17 - pow(c / 4.0, 1.4);
          return pow(abs(c), 8.0);
        }
        void main() {
          float under = clamp(-vSpot.y / uDepth, 0.0, 1.0);
          vec2 bend = slopeAt(vSpot.xz, 0.12, 1.6) * 0.35 * under;
          bool floorFace = abs(vFace.y) > 0.5;
          vec2 at = floorFace ? vSpot.xz + bend : vec2(vSpot.x + vSpot.z, vSpot.y) + bend;
          // Mosaic: small tiles, each with its own shade, and pale joints.
          vec2 tile = at * 3.2;
          float seed = fract(sin(dot(floor(tile), vec2(12.9898, 78.233))) * 43758.5453);
          vec2 joint = abs(fract(tile) - 0.5);
          float width = fwidth(tile.x) + fwidth(tile.y);
          float grout = smoothstep(0.44 - width, 0.5, max(joint.x, joint.y)) * clamp(1.0 - width * 1.4, 0.0, 1.0);
          vec3 color = uLight * (0.86 + seed * 0.2);
          color = mix(color, vec3(0.86, 0.95, 0.96), grout * 0.5);
          // Lane lines on the deep pools.
          if (floorFace && uDepth > 1.5) {
            float lane = abs(fract(vSpot.z / 4.0 + bend.y) - 0.5);
            color = mix(color, vec3(0.02, 0.14, 0.32), smoothstep(0.045, 0.035, lane) * 0.75);
          }
          float web = caustics(at * 0.23) * (floorFace ? 1.0 : 0.5);
          vec3 day = color * (0.62 + web * 1.25);
          vec3 lamps = color * vec3(0.32, 0.95, 1.15) * (0.55 + web * 0.7 + (1.0 - under) * 0.25);
          vec3 lit = mix(day, lamps, uNight);
          lit = mix(lit, uDeep * mix(1.0, 0.55, uNight), 1.0 - exp(-under * uDepth * 0.5));
          gl_FragColor = vec4(lit, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`.replaceAll("TAU2", "6.28318530718"),
    });
    this.materials.push(material);
    return material;
  }

  dispose() {
    this.shared.uWaves.value.dispose();
    for (const m of this.materials) m.dispose();
  }
}
