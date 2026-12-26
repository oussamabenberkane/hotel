"use client";

import { useEffect, useRef, useState } from "react";
import { formatClock, sim, type Sim } from "@/lib/ai/engine";
import { SCRIPTED, type Incident, type ScriptedKind } from "@/lib/ai/incidents";
import { ZONE_LIST, ZONES } from "@/lib/ai/site-plan";
import { CloseIcon, MinusIcon, PlusIcon } from "../icons";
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
  const { workers, clock, night } = useSim(source);
  const canvas = useRef<HTMLCanvasElement>(null);
  const feed = useRef<HTMLDivElement>(null);
  const boxes = useRef<HTMLDivElement>(null);
  const labels = useRef(new Map<string, HTMLElement>());
  const [scene, setScene] = useState<SiteScene | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let made: SiteScene | null = null;
    let gone = false;
    const observer = new ResizeObserver(() => made?.resize());
    import("./scene")
      .then(({ SiteScene }) => {
        if (gone) return;
        made = new SiteScene(el, source, labels.current);
        observer.observe(el.parentElement!);
        setScene(made);
      })
      .catch(() => {
        if (!gone) setFailed(true);
      });
    return () => {
      gone = true;
      observer.disconnect();
      made?.dispose();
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
    const layer = boxes.current;
    const host = canvas.current?.parentElement;
    if (!scene || !frame || !layer || !host) return;
    const measure = () => {
      const a = host.getBoundingClientRect();
      const b = frame.getBoundingClientRect();
      scene.setFeed({ x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height }, (tracked) =>
        drawBoxes(layer, tracked),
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
  }, [scene, incidentId]);

  const label = (id: string) => (el: HTMLElement | null) => {
    if (el) labels.current.set(id, el);
    else labels.current.delete(id);
  };

  return (
    <div className="relative isolate h-[clamp(26rem,64vh,44rem)] overflow-hidden rounded-[20px] bg-[#dfe9ed]">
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
      ) : null}

      <div
        className={`pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-500 ${scene ? "" : "opacity-0"}`}
        aria-hidden="true"
      >
        {ZONE_LIST.map((z) => (
          <span
            key={z.id}
            ref={label(`zone:${z.id}`)}
            className={`absolute top-0 left-0 text-xs font-semibold whitespace-nowrap max-md:hidden ${night ? "text-white/85" : "text-[#34505e]"}`}
          >
            {z.name}
          </span>
        ))}
        {workers.map((w) => {
          const alert = w.status === "hors-zone";
          const show = alert || w.id === workerId || w.status === "en-mission";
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
            <div ref={boxes} aria-hidden="true" />
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Detection frames, updated on every frame of the feed: plain DOM, so React does not re-render. */
function drawBoxes(layer: HTMLDivElement, tracked: readonly Tracked[]) {
  while (layer.children.length < tracked.length) {
    const box = document.createElement("div");
    box.className = "ai-box";
    box.append(document.createElement("span"));
    layer.append(box);
  }
  Array.from(layer.children).forEach((node, i) => {
    const el = node as HTMLElement;
    const t = tracked[i];
    el.hidden = !t;
    if (!t) return;
    el.dataset.tone = t.tone;
    el.style.transform = `translate(${t.x.toFixed(1)}px, ${t.y.toFixed(1)}px)`;
    el.style.width = `${t.w.toFixed(1)}px`;
    el.style.height = `${t.h.toFixed(1)}px`;
    const label = el.firstElementChild as HTMLElement;
    if (label.textContent !== t.label) label.textContent = t.label;
    label.hidden = t.label === "";
  });
}
