/**
 * The statistics charts draw their marks with WebGL: one shader, one instanced quad per mark.
 * Bars, lines and dots are signed-distance shapes, so edges stay sharp at any size. Axes, labels and
 * tooltips are SVG on top (see Plot.tsx), so every number is real text.
 */
export type Mark =
  /** Grows from `base` (y for upright bars, x for lying ones; own edge by default). Rounded at the far end only. */
  | {
      kind: "bar";
      x: number;
      y: number;
      w: number;
      h: number;
      color: string;
      flat?: boolean;
      lying?: boolean;
      base?: number;
    }
  | { kind: "line"; x0: number; y0: number; x1: number; y1: number; width: number; color: string }
  | { kind: "dot"; x: number; y: number; r: number; color: string };

const VERTEX = `#version 300 es
in vec2 aCorner;
in vec4 aBox;    // centre x, y, half width, half height
in vec4 aSeg;    // line ends, or: unused, unused, baseline, lying
in vec3 aColor;
in vec2 aInfo;   // kind (0 bar, 1 line, 2 dot), radius
uniform vec2 uView;
uniform float uGrow;
out vec2 vP;
flat out vec4 vBox;
flat out vec4 vSeg;
flat out vec3 vColor;
flat out vec2 vInfo;
void main() {
  vec4 box = aBox;
  if (aInfo.x < 0.5) {
    float delay = clamp(box.x / uView.x, 0.0, 1.0) * 0.35;
    float g = clamp((uGrow - delay) / 0.65, 0.0, 1.0);
    g = 1.0 - pow(1.0 - g, 3.0);
    if (aSeg.w > 0.5) { box.x = aSeg.z + (box.x - aSeg.z) * g; box.z *= g; }
    else { box.y = aSeg.z - (aSeg.z - box.y) * g; box.w *= g; }
  }
  vec2 p = box.xy + aCorner * (box.zw + 1.5);
  vP = p; vBox = box; vSeg = aSeg; vColor = aColor; vInfo = aInfo;
  vec2 clip = p / uView * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vP;
flat in vec4 vBox;
flat in vec4 vSeg;
flat in vec3 vColor;
flat in vec2 vInfo;
uniform vec2 uView;
uniform float uGrow;
uniform float uPx;
out vec4 color;
void main() {
  float d;
  if (vInfo.x < 0.5) {
    // Rounded at the data end, square on the baseline: the box is extended past the baseline.
    vec2 c = vBox.xy; vec2 b = vBox.zw; float r = min(vInfo.y, min(b.x, b.y) * 2.0);
    if (vSeg.w > 0.5) { c.x -= r; b.x += r; } else { c.y += r; b.y += r; }
    vec2 q = abs(vP - c) - b + r;
    d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
    d = max(d, vSeg.w > 0.5 ? (vBox.x - vBox.z) - vP.x : vP.y - (vBox.y + vBox.w));
  } else if (vInfo.x < 1.5) {
    vec2 pa = vP - vSeg.xy; vec2 ba = vSeg.zw - vSeg.xy;
    d = length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)) - vInfo.y;
    d = max(d, vP.x - uView.x * uGrow * 1.02);
  } else {
    d = length(vP - vBox.xy) - vInfo.y * clamp((uGrow * uView.x - vBox.x) / 40.0 + 0.2, 0.0, 1.0);
  }
  float a = clamp(0.5 - d / uPx, 0.0, 1.0);
  if (a <= 0.0) discard;
  color = vec4(vColor * a, a);
}`;

const STRIDE = 13;

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export class MarkRenderer {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private data: WebGLBuffer;
  private count = 0;

  /** Throws when WebGL 2 is not available: the caller then draws the same marks in SVG. */
  constructor(
    private canvas: HTMLCanvasElement,
    private view: { w: number; h: number },
  ) {
    const gl = canvas.getContext("webgl2", { antialias: false, premultipliedAlpha: true });
    if (!gl) throw new Error("WebGL 2 is not available");
    this.gl = gl;
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
      return shader;
    };
    this.program = gl.createProgram()!;
    gl.attachShader(this.program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(this.program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(this.program);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) throw new Error("link");
    gl.useProgram(this.program);

    const corners = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(this.program, "aCorner");
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

    this.data = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.data);
    let offset = 0;
    for (const [name, size] of [
      ["aBox", 4],
      ["aSeg", 4],
      ["aColor", 3],
      ["aInfo", 2],
    ] as const) {
      const at = gl.getAttribLocation(this.program, name);
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, STRIDE * 4, offset * 4);
      gl.vertexAttribDivisor(at, 1);
      offset += size;
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  set(marks: readonly Mark[]) {
    const out: number[] = [];
    for (const m of marks) {
      const c = rgb(m.color);
      if (m.kind === "bar") {
        const baseline = m.base ?? (m.lying ? m.x : m.y + m.h);
        out.push(
          m.x + m.w / 2,
          m.y + m.h / 2,
          m.w / 2,
          m.h / 2,
          0,
          0,
          baseline,
          m.lying ? 1 : 0,
          ...c,
          0,
          m.flat ? 0 : 4,
        );
      } else if (m.kind === "line") {
        const r = m.width / 2;
        out.push(
          (m.x0 + m.x1) / 2,
          (m.y0 + m.y1) / 2,
          Math.abs(m.x1 - m.x0) / 2 + r,
          Math.abs(m.y1 - m.y0) / 2 + r,
          m.x0,
          m.y0,
          m.x1,
          m.y1,
          ...c,
          1,
          r,
        );
      } else {
        out.push(m.x, m.y, m.r, m.r, 0, 0, 0, 0, ...c, 2, m.r);
      }
    }
    this.count = marks.length;
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.data);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(out), this.gl.DYNAMIC_DRAW);
  }

  draw(grow: number) {
    const { gl, canvas, view } = this;
    const ratio = Math.min(window.devicePixelRatio, 2);
    const w = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const h = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const at = (name: string) => gl.getUniformLocation(this.program, name);
    gl.uniform2f(at("uView"), view.w, view.h);
    gl.uniform1f(at("uGrow"), grow);
    gl.uniform1f(at("uPx"), view.w / w);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count);
  }

  dispose() {
    this.gl.deleteBuffer(this.data);
    this.gl.deleteProgram(this.program);
  }
}
