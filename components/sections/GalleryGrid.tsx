"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { gallerySection, type GalleryItem } from "@/content/gallery";
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon } from "@/components/ui/icons";
import { Unveil } from "@/components/motion/Unveil";
import { ImageSlot, type ImageTone } from "@/components/ui/ImageSlot";

const tones: ImageTone[] = ["deep", "lagon", "deep", "sand", "lagon"];

function ratioValue(ratio: GalleryItem["ratio"]): number {
  const [w, h] = ratio.split("/").map(Number);
  return (w ?? 1) / (h ?? 1);
}

export function GalleryGrid({ items }: { items: GalleryItem[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const lastTrigger = useRef<HTMLElement | null>(null);
  const [index, setIndex] = useState<number | null>(null);

  const step = useCallback(
    (delta: number) => {
      setIndex((current) =>
        current === null ? current : (current + delta + items.length) % items.length,
      );
    },
    [items.length],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (index !== null && !dialog.open) dialog.showModal();
    if (index === null && dialog.open) dialog.close();
  }, [index]);

  const current = index === null ? null : items[index];

  return (
    <>
      <ul className="columns-2 gap-3 sm:columns-3 sm:gap-4 lg:grid lg:h-[clamp(360px,68svh,640px)] lg:grid-cols-6 lg:grid-rows-2 lg:gap-3">
        {items.map((item, i) => (
          <li
            key={item.id}
            className={`mb-3 break-inside-avoid sm:mb-4 lg:mb-0 lg:min-h-0 ${i === 0 ? "lg:col-span-2 lg:row-span-2" : ""} ${i === items.length - 1 && items.length % 2 === 0 ? "lg:col-span-2" : ""}`}
          >
            <button
              type="button"
              aria-label={gallerySection.open(item.label)}
              onClick={(event) => {
                lastTrigger.current = event.currentTarget;
                setIndex(i);
              }}
              className="group relative block w-full cursor-zoom-in overflow-hidden lg:h-full [&_img]:transition-transform [&_img]:duration-[1400ms] [&_img]:ease-[cubic-bezier(0.22,1,0.36,1)] hover:[&_img]:scale-[1.07] motion-reduce:[&_img]:transition-none"
            >
              <Unveil
                ratio={item.ratio}
                className="relative lg:aspect-auto! lg:h-full"
                delay={(i % 4) * 0.08}
              >
                <ImageSlot
                  src={item.src}
                  alt={item.alt}
                  label={item.label}
                  ratio={item.ratio}
                  tone={tones[i % tones.length]}
                  shape="rounded"
                  className="h-full"
                  sizes="(min-width: 1024px) 24vw, 48vw"
                />
              </Unveil>
              <span className="from-abyss-950/85 pointer-events-none absolute inset-x-0 bottom-0 translate-y-full bg-gradient-to-t to-transparent px-4 pt-10 pb-3 text-left text-sm font-medium text-white transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0 group-focus-visible:translate-y-0 motion-reduce:transition-none">
                {item.label}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialogRef}
        aria-label={gallerySection.dialogLabel}
        onClose={() => {
          setIndex(null);
          lastTrigger.current?.focus();
        }}
        onClick={(event) => {
          if (event.target === dialogRef.current) setIndex(null);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") step(1);
          if (event.key === "ArrowLeft") step(-1);
        }}
        className="lightbox on-dark backdrop:bg-abyss-950/92 m-auto max-h-none max-w-none overflow-visible bg-transparent p-0 text-white backdrop:backdrop-blur-sm"
      >
        {current ? (
          <div className="relative flex flex-col items-center gap-4 p-4 sm:p-8">
            <div style={{ width: `min(88vw, calc(70vh * ${ratioValue(current.ratio)}))` }}>
              <ImageSlot
                src={current.src}
                alt={current.alt}
                label={current.label}
                ratio={current.ratio}
                tone="lagon"
                sizes="90vw"
              />
            </div>
            <p className="text-center text-sm" aria-live="polite">
              {current.label} · {gallerySection.counter((index ?? 0) + 1, items.length)}
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label={gallerySection.previous}
                className="grid size-12 cursor-pointer place-items-center bg-white/15 transition-all duration-200 hover:scale-105 hover:bg-white/30 active:scale-95"
              >
                <ChevronLeftIcon className="size-6" />
              </button>
              <button
                type="button"
                onClick={() => setIndex(null)}
                aria-label={gallerySection.close}
                className="bg-coral-400 text-accent-900 hover:bg-coral-300 grid size-12 cursor-pointer place-items-center transition-all duration-200 hover:scale-105 active:scale-95"
              >
                <CloseIcon className="size-6" />
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                aria-label={gallerySection.next}
                className="grid size-12 cursor-pointer place-items-center bg-white/15 transition-all duration-200 hover:scale-105 hover:bg-white/30 active:scale-95"
              >
                <ChevronRightIcon className="size-6" />
              </button>
            </div>
          </div>
        ) : null}
      </dialog>
    </>
  );
}
