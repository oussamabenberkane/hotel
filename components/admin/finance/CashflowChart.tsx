"use client";

import Link from "next/link";
import { useMemo } from "react";
import type { Mark } from "../charts/marks";
import { Plot, usePlotWidth } from "../charts/Plot";
import { formatMonth } from "@/lib/dates";
import { formatDA } from "@/lib/format";
import type { MonthPoint } from "@/lib/queries/admin/finance";

const H = 232;
const PAD = { left: 52, right: 8, top: 14, bottom: 30 };

const short = new Intl.DateTimeFormat("fr-FR", { month: "short", timeZone: "UTC" });
const monthShort = (m: string) => short.format(new Date(`${m}-01T00:00:00Z`)).replace(".", "");

/** 1 250 000 → "1,25 M", 480 000 → "480 k". */
function compact(n: number): string {
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(2)} M`.replace(".", ",");
  if (n >= 1_000) return `${Math.round(n / 1_000)} k`;
  return String(n);
}

/** A round upper bound so the grid lines land on readable numbers. */
function niceMax(max: number): number {
  if (max <= 0) return 100_000;
  const pow = 10 ** Math.floor(Math.log10(max));
  for (const step of [1, 1.5, 2, 3, 5, 10]) if (step * pow >= max) return step * pow;
  return max;
}

/**
 * Twelve months of money in (blue) and money out (coral), side by side. The selected month sits on
 * a pale band; every month is a link. The bars are drawn with WebGL (charts/Plot.tsx). A table for screen readers carries the same numbers.
 */
export function CashflowChart({ series, selected }: { series: MonthPoint[]; selected: string }) {
  const [ref, W] = usePlotWidth(720);
  const top = niceMax(Math.max(...series.flatMap((p) => [p.income, p.spent])));
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const slot = innerW / series.length;
  const barW = Math.min(18, slot * 0.3);
  const y = (v: number) => PAD.top + innerH - (v / top) * innerH;
  const ticks = [0, 0.5, 1].map((t) => t * top);
  const marks = useMemo(() => {
    const base = PAD.top + innerH;
    return series.flatMap((p, i): Mark[] => {
      const cx = PAD.left + i * slot + slot / 2;
      const bar = (value: number, x: number, color: string): Mark => {
        const h = (value / top) * innerH;
        return { kind: "bar", x, y: base - h, w: barW, h, color };
      };
      return [bar(p.income, cx - barW - 1.5, "#0a86ab"), bar(p.spent, cx + 1.5, "#ff6b4a")];
    });
  }, [series, slot, barW, innerH, top]);

  return (
    <figure>
      <div ref={ref}>
        <Plot
          width={W}
          height={H}
          marks={marks}
          label="Encaissements et dépenses sur douze mois"
          grid={
            <>
              {series.map((p, i) =>
                p.month === selected ? (
                  <rect
                    key={p.month}
                    x={PAD.left + i * slot + 2}
                    y={PAD.top}
                    width={slot - 4}
                    height={innerH}
                    rx="6"
                    fill="#e8f4f9"
                  />
                ) : null,
              )}
              {ticks.map((t) => (
                <line
                  key={t}
                  x1={PAD.left}
                  x2={W - PAD.right}
                  y1={y(t)}
                  y2={y(t)}
                  stroke={t === 0 ? "#b8cad3" : "#e3edf1"}
                />
              ))}
            </>
          }
        >
          {ticks.map((t) => (
            <text
              key={t}
              x={PAD.left - 8}
              y={y(t) + 4}
              textAnchor="end"
              fontSize="12"
              fill="#5d7685"
            >
              {compact(t)}
            </text>
          ))}
          {series.map((p, i) => {
            const x0 = PAD.left + i * slot;
            const cx = x0 + slot / 2;
            const isSel = p.month === selected;
            return (
              <Link
                key={p.month}
                href={`/admin/finances?mois=${p.month}`}
                aria-label={`${formatMonth(`${p.month}-01`)} : encaissé ${formatDA(p.income)}, dépensé ${formatDA(p.spent)}`}
              >
                <rect
                  x={x0}
                  y={PAD.top}
                  width={slot}
                  height={innerH + PAD.bottom}
                  fill="transparent"
                />
                <text
                  x={cx}
                  y={H - 9}
                  textAnchor="middle"
                  fontSize="11.5"
                  fontWeight={isSel ? 700 : 400}
                  fill={isSel ? "#05283a" : "#5d7685"}
                >
                  {monthShort(p.month)}
                </text>
              </Link>
            );
          })}
        </Plot>
      </div>
      <figcaption className="text-ink-muted mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <span className="inline-flex items-center gap-2">
          <span className="size-2.5 rounded-sm bg-[#0a86ab]" aria-hidden="true" />
          Encaissé
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="size-2.5 rounded-sm bg-[#ff6b4a]" aria-hidden="true" />
          Dépensé
        </span>
      </figcaption>
      <table className="sr-only">
        <caption>Encaissé et dépensé par mois</caption>
        <thead>
          <tr>
            <th scope="col">Mois</th>
            <th scope="col">Encaissé</th>
            <th scope="col">Dépensé</th>
          </tr>
        </thead>
        <tbody>
          {series.map((p) => (
            <tr key={p.month}>
              <th scope="row">{formatMonth(`${p.month}-01`)}</th>
              <td>{formatDA(p.income)}</td>
              <td>{formatDA(p.spent)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
