"use client";

import { useMemo, useState } from "react";
import type { Mark } from "./marks";
import { Plot, usePlotWidth } from "./Plot";

export type Series = { name: string; color: string };
export type Row = { label: string; long: string; values: readonly number[] };
type Common = {
  data: readonly Row[];
  series: readonly Series[];
  /** What the chart shows, for the table and screen readers. */
  title: string;
  /** After every number: " %", " DA"… */
  unit?: string;
  max?: number;
  min?: number;
};

const INK = "#0a2333";
const MUTED = "#526a7a";
const LINE = "#e3edf1";
const BASE = "#b8cad3";
const text = (n: number, unit = "") => `${n.toLocaleString("fr-FR")}${unit}`;

function niceMax(max: number): number {
  if (max <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(max));
  for (const step of [1, 1.5, 2, 3, 4, 5, 6, 8, 10]) if (step * pow >= max) return step * pow;
  return max;
}

function Legend({ series }: { series: readonly Series[] }) {
  if (series.length < 2) return null;
  return (
    <ul className="text-ink-muted mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
      {series.map((s) => (
        <li key={s.name} className="inline-flex items-center gap-2">
          <span
            className="size-2.5 rounded-sm"
            style={{ background: s.color }}
            aria-hidden="true"
          />
          {s.name}
        </li>
      ))}
    </ul>
  );
}

function DataTable({ data, series, title, unit }: Common) {
  return (
    <table className="sr-only">
      <caption>{title}</caption>
      <thead>
        <tr>
          <th scope="col">Élément</th>
          {series.map((s) => (
            <th key={s.name} scope="col">
              {s.name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.map((row) => (
          <tr key={row.long}>
            <th scope="row">{row.long}</th>
            {row.values.map((v, i) => (
              <td key={i}>{text(v, unit)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Tooltip({
  row,
  series,
  unit,
  left,
  top,
}: {
  row: Row;
  series: readonly Series[];
  unit?: string;
  left: string;
  top: number;
}) {
  return (
    <div
      className="pointer-events-none absolute z-10 w-max max-w-64 rounded-xl bg-[var(--a-navy)] px-3 py-2 text-[0.8125rem] text-white shadow-lg"
      style={{ left, top, transform: "translate(-50%, -100%)" }}
    >
      <p className="font-semibold">{row.long}</p>
      {row.values.map((v, i) => (
        <p key={i} className="flex items-center gap-2 text-white/85">
          <span
            className="size-2 rounded-sm"
            style={{ background: series[i]?.color }}
            aria-hidden="true"
          />
          {series.length > 1 ? `${series[i]?.name} : ` : ""}
          <span className="font-semibold text-white">{text(v, unit)}</span>
        </p>
      ))}
    </div>
  );
}

/** Upright bars: grouped by default, or stacked. */
export function BarChart({
  height = 220,
  stacked = false,
  reference,
  highlight,
  ...common
}: Common & {
  height?: number;
  stacked?: boolean;
  /** One horizontal limit, such as the park's capacity. */
  reference?: { value: number; label: string };
  /** Bars above the limit take the second colour. */
  highlight?: (row: Row) => boolean;
}) {
  const { data, series, title, unit, max } = common;
  const [ref, W] = usePlotWidth();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { left: 44, right: 8, top: 22, bottom: 28 };
  const innerH = height - pad.top - pad.bottom;
  const slot = (W - pad.left - pad.right) / data.length;
  const totals = data.map((r) =>
    stacked ? r.values.reduce((a, b) => a + b, 0) : Math.max(...r.values),
  );
  const top = max ?? niceMax(Math.max(...totals, reference?.value ?? 0));
  const y = (v: number) => pad.top + innerH - (v / top) * innerH;

  const marks = useMemo(() => {
    const out: Mark[] = [];
    const base = pad.top + innerH;
    data.forEach((row, i) => {
      const cx = pad.left + slot * (i + 0.5);
      if (stacked) {
        const w = Math.min(26, slot * 0.5);
        let sum = 0;
        const filled = row.values.map((v, k) => ({ v, k })).filter((x) => x.v > 0);
        filled.forEach(({ v, k }, n) => {
          const y0 = base - (sum / top) * innerH - (n > 0 ? 2 : 0);
          sum += v;
          const y1 = base - (sum / top) * innerH;
          out.push({
            kind: "bar",
            x: cx - w / 2,
            y: y1,
            w,
            h: Math.max(1, y0 - y1),
            color: series[k]!.color,
            flat: n < filled.length - 1,
            base,
          });
        });
        return;
      }
      const w = Math.min(series.length > 1 ? 18 : 34, (slot * 0.62) / series.length);
      const total = w * series.length + 2 * (series.length - 1);
      row.values.forEach((v, k) => {
        const h = (v / top) * innerH;
        out.push({
          kind: "bar",
          x: cx - total / 2 + k * (w + 2),
          y: base - h,
          w,
          h: Math.max(1, h),
          color: highlight?.(row) ? "#ff6b4a" : series[k]!.color,
        });
      });
    });
    return out;
  }, [data, series, stacked, slot, innerH, top, highlight, pad.left, pad.top]);

  return (
    <figure>
      <Legend series={series} />
      <div ref={ref} className="relative" onPointerLeave={() => setHover(null)}>
        <Plot
          width={W}
          height={height}
          marks={marks}
          label={title}
          grid={
            <>
              {hover !== null ? (
                <rect
                  x={pad.left + slot * hover + 3}
                  y={pad.top}
                  width={slot - 6}
                  height={innerH}
                  rx="6"
                  fill="#edf5f8"
                />
              ) : null}
              {[0, 0.5, 1].map((t) => (
                <line
                  key={t}
                  x1={pad.left}
                  x2={W - pad.right}
                  y1={y(t * top)}
                  y2={y(t * top)}
                  stroke={t === 0 ? BASE : LINE}
                />
              ))}
            </>
          }
        >
          {[0, 0.5, 1].map((t) => (
            <text
              key={t}
              x={pad.left - 8}
              y={y(t * top) + 4}
              textAnchor="end"
              fontSize="12"
              fill={MUTED}
            >
              {text(t * top)}
            </text>
          ))}
          {reference ? (
            <>
              <line
                x1={pad.left}
                x2={W - pad.right}
                y1={y(reference.value)}
                y2={y(reference.value)}
                stroke={INK}
                strokeDasharray="4 4"
              />
              <text
                x={W - pad.right}
                y={y(reference.value) - 6}
                textAnchor="end"
                fontSize="12"
                fontWeight="600"
                fill={INK}
              >
                {reference.label}
              </text>
            </>
          ) : null}
          {data.map((row, i) => (
            <g key={row.long}>
              <text
                x={pad.left + slot * (i + 0.5)}
                y={height - 8}
                textAnchor="middle"
                fontSize="12"
                fontWeight={hover === i ? 700 : 400}
                fill={hover === i ? INK : MUTED}
              >
                {row.label}
              </text>
              <rect
                x={pad.left + slot * i}
                y={0}
                width={slot}
                height={height}
                fill="transparent"
                onPointerEnter={() => setHover(i)}
                onClick={() => setHover(i)}
              />
            </g>
          ))}
        </Plot>
        {hover !== null && data[hover] ? (
          <Tooltip
            row={data[hover]}
            series={series}
            unit={unit}
            left={`clamp(5rem, ${pad.left + slot * (hover + 0.5)}px, calc(100% - 5rem))`}
            top={Math.max(46, y(totals[hover]!) - 6)}
          />
        ) : null}
      </div>
      <DataTable {...common} />
    </figure>
  );
}

/** Lying bars, one per row, stacked when there are several series. The total is written at the end. */
export function RowChart({
  rowHeight = 30,
  labelWidth = 132,
  max,
  ...common
}: Common & { rowHeight?: number; labelWidth?: number }) {
  const { data, series, title, unit } = common;
  const [ref, W] = usePlotWidth();
  const [hover, setHover] = useState<number | null>(null);
  const height = data.length * rowHeight;
  const totals = data.map((r) => r.values.reduce((a, b) => a + b, 0));
  const top = max ?? niceMax(Math.max(...totals));
  const innerW = Math.max(40, W - labelWidth - 52);

  const marks = useMemo(() => {
    const out: Mark[] = [];
    data.forEach((row, i) => {
      let sum = 0;
      row.values.forEach((v, k) => {
        if (v <= 0) return;
        const x0 = labelWidth + (sum / top) * innerW + (sum > 0 ? 2 : 0);
        sum += v;
        const x1 = labelWidth + (sum / top) * innerW;
        out.push({
          kind: "bar",
          x: x0,
          y: i * rowHeight + rowHeight / 2 - 6,
          w: Math.max(1, x1 - x0),
          h: 12,
          color: series[k]!.color,
          flat: k < row.values.length - 1,
          lying: true,
          base: labelWidth,
        });
      });
    });
    return out;
  }, [data, series, top, innerW, rowHeight, labelWidth]);

  return (
    <figure>
      <Legend series={series} />
      <div ref={ref} className="relative" onPointerLeave={() => setHover(null)}>
        <Plot
          width={W}
          height={height}
          marks={marks}
          label={title}
          grid={
            hover !== null ? (
              <rect
                x={0}
                y={hover * rowHeight}
                width={W}
                height={rowHeight}
                rx="6"
                fill="#edf5f8"
              />
            ) : null
          }
        >
          {data.map((row, i) => (
            <g key={row.long}>
              <text
                x={0}
                y={i * rowHeight + rowHeight / 2 + 4.5}
                fontSize="13"
                fontWeight="500"
                fill={INK}
              >
                {row.label}
              </text>
              <text
                x={labelWidth + (totals[i]! / top) * innerW + 8}
                y={i * rowHeight + rowHeight / 2 + 4.5}
                fontSize="13"
                fontWeight="600"
                fill={INK}
              >
                {text(totals[i]!, unit)}
              </text>
              <rect
                x={0}
                y={i * rowHeight}
                width={W}
                height={rowHeight}
                fill="transparent"
                onPointerEnter={() => setHover(i)}
                onClick={() => setHover(i)}
              />
            </g>
          ))}
        </Plot>
        {hover !== null && data[hover] && series.length > 1 ? (
          <Tooltip
            row={data[hover]}
            series={series}
            unit={unit}
            left="60%"
            top={Math.max(78, hover * rowHeight)}
          />
        ) : null}
      </div>
      <DataTable {...common} />
    </figure>
  );
}

export function LineChart({ height = 200, ...common }: Common & { height?: number }) {
  const { data, series, title, unit, max, min = 0 } = common;
  const [ref, W] = usePlotWidth();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { left: 44, right: 18, top: 16, bottom: 28 };
  const innerH = height - pad.top - pad.bottom;
  const top = max ?? niceMax(Math.max(...data.flatMap((r) => r.values)));
  const step = (W - pad.left - pad.right) / Math.max(1, data.length - 1);
  const y = (v: number) => pad.top + innerH - ((v - min) / (top - min)) * innerH;

  const marks = useMemo(() => {
    const out: Mark[] = [];
    const at = (v: number) => pad.top + innerH - ((v - min) / (top - min)) * innerH;
    series.forEach((s, k) => {
      for (let i = 1; i < data.length; i++) {
        out.push({
          kind: "line",
          x0: pad.left + step * (i - 1),
          y0: at(data[i - 1]!.values[k]!),
          x1: pad.left + step * i,
          y1: at(data[i]!.values[k]!),
          width: 2.25,
          color: s.color,
        });
      }
    });
    series.forEach((s, k) => {
      const last = data.length - 1;
      out.push({
        kind: "dot",
        x: pad.left + step * last,
        y: at(data[last]!.values[k]!),
        r: 6,
        color: "#ffffff",
      });
      out.push({
        kind: "dot",
        x: pad.left + step * last,
        y: at(data[last]!.values[k]!),
        r: 4,
        color: s.color,
      });
    });
    return out;
  }, [data, series, step, innerH, top, min, pad.left, pad.top]);

  return (
    <figure>
      <Legend series={series} />
      <div ref={ref} className="relative" onPointerLeave={() => setHover(null)}>
        <Plot
          width={W}
          height={height}
          marks={marks}
          label={title}
          grid={
            <>
              {[0, 0.5, 1].map((t) => (
                <line
                  key={t}
                  x1={pad.left}
                  x2={W - pad.right}
                  y1={y(min + t * (top - min))}
                  y2={y(min + t * (top - min))}
                  stroke={t === 0 ? BASE : LINE}
                />
              ))}
              {hover !== null ? (
                <line
                  x1={pad.left + step * hover}
                  x2={pad.left + step * hover}
                  y1={pad.top}
                  y2={pad.top + innerH}
                  stroke={BASE}
                />
              ) : null}
            </>
          }
        >
          {[0, 0.5, 1].map((t) => (
            <text
              key={t}
              x={pad.left - 8}
              y={y(min + t * (top - min)) + 4}
              textAnchor="end"
              fontSize="12"
              fill={MUTED}
            >
              {text(Math.round((min + t * (top - min)) * 10) / 10)}
            </text>
          ))}
          {data.map((row, i) => (
            <g key={row.long}>
              <text
                x={pad.left + step * i}
                y={height - 8}
                textAnchor="middle"
                fontSize="12"
                fontWeight={hover === i ? 700 : 400}
                fill={hover === i ? INK : MUTED}
              >
                {row.label}
              </text>
              {hover === i
                ? row.values.map((v, k) => (
                    <circle
                      key={k}
                      cx={pad.left + step * i}
                      cy={y(v)}
                      r="4.5"
                      fill={series[k]!.color}
                      stroke="#fff"
                      strokeWidth="2"
                    />
                  ))
                : null}
              <rect
                x={pad.left + step * (i - 0.5)}
                y={0}
                width={step}
                height={height}
                fill="transparent"
                onPointerEnter={() => setHover(i)}
                onClick={() => setHover(i)}
              />
            </g>
          ))}
        </Plot>
        {hover !== null && data[hover] ? (
          <Tooltip
            row={data[hover]}
            series={series}
            unit={unit}
            left={`clamp(6rem, ${pad.left + step * hover}px, calc(100% - 6rem))`}
            top={Math.max(64, y(Math.max(...data[hover].values)) - 10)}
          />
        ) : null}
      </div>
      <DataTable {...common} />
    </figure>
  );
}
