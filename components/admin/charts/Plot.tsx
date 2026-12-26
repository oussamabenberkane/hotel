"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { MarkRenderer, type Mark } from "./marks";

/** The real width of a chart in pixels, so labels keep the same size on every screen. */
export function usePlotWidth(initial = 640) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      const w = Math.round(entry?.contentRect.width ?? 0);
      if (w > 0) setWidth(w);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

function SvgMarks({ marks }: { marks: readonly Mark[] }) {
  return marks.map((m, i) =>
    m.kind === "bar" ? (
      <rect key={i} x={m.x} y={m.y} width={m.w} height={m.h} rx={m.flat ? 0 : 3} fill={m.color} />
    ) : m.kind === "line" ? (
      <line
        key={i}
        x1={m.x0}
        y1={m.y0}
        x2={m.x1}
        y2={m.y1}
        stroke={m.color}
        strokeWidth={m.width}
        strokeLinecap="round"
      />
    ) : (
      <circle key={i} cx={m.x} cy={m.y} r={m.r} fill={m.color} />
    ),
  );
}

/**
 * A plot in three layers: grid (SVG), marks (WebGL), then text and hover targets (SVG). Without
 * WebGL 2 the marks are drawn in SVG instead, so the chart is never empty.
 */
export function Plot({
  width,
  height,
  marks,
  grid,
  children,
  label,
}: {
  width: number;
  height: number;
  marks: readonly Mark[];
  grid?: ReactNode;
  children?: ReactNode;
  label: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<MarkRenderer | null>(null);
  const grown = useRef(false);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let frame = 0;
    try {
      renderer.current = new MarkRenderer(el, { w: width, h: height });
      renderer.current.set(marks);
    } catch {
      frame = requestAnimationFrame(() => setFallback(true));
      return () => cancelAnimationFrame(frame);
    }
    const still = grown.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    const tick = (now: number) => {
      const p = still ? 1 : Math.min(1, (now - start) / 900);
      renderer.current?.draw(p);
      if (p < 1) frame = requestAnimationFrame(tick);
      else grown.current = true;
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      renderer.current?.dispose();
      renderer.current = null;
    };
  }, [marks, width, height]);

  const viewBox = `0 0 ${width} ${height}`;
  return (
    <div className="relative" style={{ height }}>
      <svg viewBox={viewBox} className="absolute inset-0 size-full" aria-hidden="true">
        {grid}
        {fallback ? <SvgMarks marks={marks} /> : null}
      </svg>
      {fallback ? null : (
        <canvas
          ref={canvas}
          className="pointer-events-none absolute inset-0 size-full"
          aria-hidden="true"
        />
      )}
      <svg viewBox={viewBox} className="absolute inset-0 size-full" role="group" aria-label={label}>
        {children}
      </svg>
    </div>
  );
}
