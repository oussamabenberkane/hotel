"use client";

import { useEffect, useRef, useState } from "react";
import { formatClock, sim, type Sim } from "@/lib/ai/engine";
import { SCRIPTED, type Incident, type ScriptedKind } from "@/lib/ai/incidents";
import { readingOf, type Reading } from "@/lib/ai/detection";
import { ZONE_LIST, ZONES } from "@/lib/ai/site-plan";
import { CloseIcon, MinusIcon, PlusIcon } from "../icons";
import { useReading } from "./Analysis";
import type { SiteScene, Tracked, ViewSide } from "./scene";
import { dismissAlert, setAiUi } from "./ui-state";
import { useSim } from "./useSim";

/** The WebGL model with its labels and, for the current alert, the camera feed in a corner. */
export function SiteView({
  side,
  workerId,
  incident,
  source = sim,
  live = true,
}: {
  side: ViewSide;
  workerId: string | null;
  incident: Incident | null;
  /** The owner's live day by default; the drills play their own simulation. */
  source?: Sim;
  /** Employees can be picked and the camera closed: only in the live view. */
  live?: boolean;
}) {
  const { workers, clock, night, gap } = useSim(source);
  const canvas = useRef<HTMLCanvasElement>(null);
  const feed = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const labels = useRef(new Map<string, HTMLElement>());
  const [scene, setScene] = useState<SiteScene | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let made: SiteScene | null = null;
    const leaving = new AbortController();
    const observer = new ResizeObserver(() => made?.resize());
    import("./scene")
      .then(({ SiteScene }) =>
        leaving.signal.aborted
          ? null
          : SiteScene.create(el, source, labels.current, leaving.signal),
      )
      .then((scene) => {
        if (!scene) return;
        if (leaving.signal.aborted) {
          scene.dispose();
          return;
        }
        made = scene;
        observer.observe(el.parentElement!);
        setScene(scene);
      })
      .catch((error: unknown) => {
        if (leaving.signal.aborted) return;
        console.warn("Relief plan unavailable", error);
        setFailed(true);
      });
    return () => {
      leaving.abort();
      observer.disconnect();
      made?.dispose();
      setScene(null);
    };
  }, [source]);

  const incidentId = incident?.id ?? null;
  const spotX = incident?.spot.x;
  const spotZ = incident?.spot.z;
  const wide =
    incident && incident.kind in SCRIPTED
      ? SCRIPTED[incident.kind as ScriptedKind].wide
      : undefined;

  useEffect(() => {
    if (!scene) return;
    if (wide) scene.view(wide);
    else if (spotX !== undefined && spotZ !== undefined) scene.focus({ x: spotX, z: spotZ });
    else scene.view(side);
  }, [scene, side, incidentId, spotX, spotZ, wide]);

  useEffect(() => {
    scene?.setSelection(workerId, incidentId);
  }, [scene, workerId, incidentId]);

  // The feed is drawn inside the main canvas, exactly behind this frame.
  useEffect(() => {
    const frame = feed.current;
    const layer = overlay.current;
    const host = canvas.current?.parentElement;
    if (!scene || !frame || !layer || !host) return;
    const measure = () => {
      const a = host.getBoundingClientRect();
      const b = frame.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio, 2);
      layer.width = Math.round(b.width * ratio);
      layer.height = Math.round(b.height * ratio);
      scene.setFeed(
        { x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height },
        (tracked) => {
          const live = source.incidents.find((i) => i.id === incidentId);
          drawAnalysis(layer, ratio, tracked, live ? readingOf(live, source) : null);
        },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    observer.observe(frame);
    return () => {
      observer.disconnect();
      scene.setFeed(null, null);
    };
  }, [scene, incidentId, source]);

  const reading = useReading(incident, source);
  const label = (id: string) => (el: HTMLElement | null) => {
    if (el) labels.current.set(id, el);
    else labels.current.delete(id);
  };

  return (
    <div className="relative isolate h-[clamp(26rem,64vh,44rem)] overflow-hidden rounded-[20px] bg-[#c9dbe6]">
      <canvas
        ref={canvas}
        className="absolute inset-0 size-full cursor-grab active:cursor-grabbing"
        role="img"
        aria-label="Plan en relief de l’hôtel et du parc, avec la position des employés. La liste sous le plan donne les mêmes informations."
        onClick={(event) => {
          if (!live) return;
          const box = event.currentTarget.getBoundingClientRect();
          const id = scene?.pick(event.clientX - box.left, event.clientY - box.top);
          if (id) setAiUi({ workerId: id === workerId ? null : id });
        }}
      />
      {failed ? (
        <p className="text-ink-muted absolute inset-0 grid place-items-center p-8 text-center">
          Le plan en relief ne peut pas s’afficher sur cet appareil. La liste ci-dessous montre où
          se trouve chaque employé.
        </p>
      ) : scene ? null : (
        <p
          className="pointer-events-none absolute inset-0 grid place-content-center gap-3 text-center font-semibold text-[#34505e]"
          role="status"
        >
          Préparation du plan en relief
          <span
            className="mx-auto h-1.5 w-40 overflow-hidden rounded-full bg-white/60"
            aria-hidden="true"
          >
            <span className="block h-full w-1/3 animate-pulse rounded-full bg-[var(--a-primary)] motion-reduce:animate-none" />
          </span>
        </p>
      )}

      <div
        className={`pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-500 ${scene ? "" : "opacity-0"}`}
        aria-hidden="true"
      >
        {ZONE_LIST.map((z) => (
          <span
            key={z.id}
            ref={label(`zone:${z.id}`)}
            className={`absolute top-0 left-0 text-xs font-semibold whitespace-nowrap max-md:hidden ${night ? "text-white/90 [text-shadow:0_1px_3px_rgb(0_0_0/0.8)]" : "rounded-md bg-white/75 px-1.5 text-[#1d3a48]"}`}
          >
            {z.name}
          </span>
        ))}
        {workers.map((w) => {
          const alert = w.status === "hors-zone" || w.status === "ecart";
          const show =
            alert ||
            w.extra ||
            w.id === workerId ||
            w.id === gap?.workerId ||
            w.id === gap?.standInId ||
            w.status === "en-mission";
          return w.status === "absent" ? null : (
            <span
              key={w.id}
              ref={label(`worker:${w.id}`)}
              className={`absolute top-0 left-0 rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-white shadow-md ${
                show ? "" : "opacity-0"
              } ${alert ? "bg-[#c93a1c]" : w.status === "en-mission" ? "bg-[#8a5600]" : "bg-[var(--a-navy)]"}`}
            >
              {w.name}
            </span>
          );
        })}
      </div>

      <div className="absolute top-3 right-3 flex flex-col overflow-hidden rounded-xl border border-[var(--a-line)] bg-white">
        <button
          type="button"
          className="cursor-pointer p-2 hover:bg-[#f3f8fa]"
          onClick={() => scene?.zoom(0.75)}
        >
          <PlusIcon className="size-5" />
          <span className="sr-only">Zoomer</span>
        </button>
        <button
          type="button"
          className="cursor-pointer border-t border-[var(--a-line)] p-2 hover:bg-[#f3f8fa]"
          onClick={() => scene?.zoom(1.33)}
        >
          <MinusIcon className="size-5" />
          <span className="sr-only">Dézoomer</span>
        </button>
      </div>

      {incident && !failed ? (
        <div className="absolute bottom-3 left-3 w-[min(24rem,calc(100%-1.5rem))] overflow-hidden rounded-2xl border-[3px] border-[var(--a-navy)] shadow-[0_24px_50px_-18px_rgb(5_40_58/0.6)]">
          <div className="flex items-center justify-between gap-3 bg-[var(--a-navy)] px-3 py-1.5 text-[0.8125rem] text-white">
            <span className="flex min-w-0 items-center gap-2">
              <span
                className="size-2 shrink-0 rounded-full bg-[var(--a-coral)]"
                aria-hidden="true"
              />
              <span className="truncate font-semibold">
                {ZONES[incident.zoneId].camera}, {ZONES[incident.zoneId].name.toLowerCase()}
              </span>
            </span>
            <span className="flex items-center gap-2">
              {formatClock(clock)}
              {live ? (
                <button
                  type="button"
                  className="cursor-pointer rounded-md p-1 hover:bg-white/15"
                  onClick={() => dismissAlert(incident.id)}
                >
                  <CloseIcon className="size-4" />
                  <span className="sr-only">Fermer la caméra</span>
                </button>
              ) : null}
            </span>
          </div>
          <div ref={feed} className="relative h-52 overflow-hidden max-sm:h-40">
            <canvas ref={overlay} className="absolute inset-0 size-full" aria-hidden="true" />
            <p className="absolute top-1.5 left-2 flex items-center gap-1.5 text-[0.6875rem] font-semibold text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.8)]">
              <span className="size-1.5 rounded-full bg-[#ff3b30]" aria-hidden="true" />
              Démonstration
            </p>
          </div>
          {reading ? (
            <div className="flex items-center gap-3 bg-[var(--a-navy)] px-3 py-1.5 text-[0.8125rem] text-white">
              <span className="min-w-0 flex-1 truncate">
                {reading.state === "brut"
                  ? "Image enregistrée, sans analyse"
                  : reading.state === "danger"
                    ? reading.verdict
                    : (reading.clues.findLast((c) => c.seen)?.text ?? "Analyse de l’image")}
              </span>
              {reading.state === "brut" ? null : (
                <span className="font-bold tabular-nums">{reading.certainty} %</span>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

const TONES = { alert: "#ff5a36", doubt: "#ffc247", staff: "#4fd1f0" } as const;

/** Frames, skeletons and names over the feed, redrawn with it: a canvas, so React stays out of it. */
function drawAnalysis(
  layer: HTMLCanvasElement,
  ratio: number,
  tracked: readonly Tracked[],
  reading: Reading | null,
) {
  const c = layer.getContext("2d");
  if (!c) return;
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, layer.width, layer.height);
  // Without the AI the image is only recorded: nothing is drawn on it.
  if (reading?.state === "brut") return;
  const people = tracked.filter((t) => t.tone === "alert").length;
  let first = true;
  for (const t of tracked) {
    // Amber while the clues add up, red once the danger is confirmed.
    const color = TONES[t.tone === "alert" && reading?.state === "analyse" ? "doubt" : t.tone];
    if (t.bones && t.tone === "alert" && people < 8) {
      c.lineCap = "round";
      c.strokeStyle = "rgb(0 0 0 / 0.35)";
      c.lineWidth = 3.5;
      trace(c, t.bones);
      c.strokeStyle = "#ffe08a";
      c.lineWidth = 1.6;
      trace(c, t.bones);
      c.fillStyle = "#fff";
      for (let i = 2; i < t.bones.length; i += 4) {
        c.beginPath();
        c.arc(t.bones[i]!, t.bones[i + 1]!, 1.7, 0, Math.PI * 2);
        c.fill();
      }
    }
    // Corners only: the person stays visible inside.
    const arm = Math.min(12, t.w * 0.28, t.h * 0.28);
    c.strokeStyle = color;
    c.lineWidth = 2;
    c.beginPath();
    for (const [x, sx] of [
      [t.x, 1],
      [t.x + t.w, -1],
    ] as const)
      for (const [y, sy] of [
        [t.y, 1],
        [t.y + t.h, -1],
      ] as const) {
        c.moveTo(x + arm * sx, y);
        c.lineTo(x, y);
        c.lineTo(x, y + arm * sy);
      }
    c.stroke();
    const text = t.label || (first && reading ? `${reading.target}, ${reading.certainty} %` : "");
    if (t.tone === "alert") first = false;
    if (!text) continue;
    c.font = "700 11px system-ui, sans-serif";
    const w = c.measureText(text).width + 10;
    const x = Math.min(Math.max(2, t.x - 1), layer.width / ratio - w - 2);
    const y = Math.max(20, t.y - 4);
    const doubt = t.tone === "alert" && reading?.state === "analyse";
    c.fillStyle = doubt ? TONES.doubt : t.tone === "alert" ? "#c93a1c" : "#0a3a52";
    c.fillRect(x, y - 15, w, 16);
    c.fillStyle = doubt ? "#2b2000" : "#fff";
    c.fillText(text, x + 5, y - 3.5);
  }
}

function trace(c: CanvasRenderingContext2D, bones: readonly number[]) {
  c.beginPath();
  for (let i = 0; i < bones.length; i += 4) {
    c.moveTo(bones[i]!, bones[i + 1]!);
    c.lineTo(bones[i + 2]!, bones[i + 3]!);
  }
  c.stroke();
}
