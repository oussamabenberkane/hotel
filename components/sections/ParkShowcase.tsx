"use client";

import Image from "next/image";
import { motion } from "motion/react";
import { useState } from "react";
import { parkShowcase } from "@/content/landing";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/icons";

const slides = parkShowcase.slides;

/**
 * Photo carousel for the park highlight. Slides cross-fade while the visible one
 * settles from a slight zoom. Works by swipe, by the two buttons, by the
 * segment indicators and by the arrow keys. It never advances on its own.
 */
export function ParkShowcase() {
  const [index, setIndex] = useState(0);
  const go = (next: number) => setIndex((next + slides.length) % slides.length);
  const caption = slides[index]?.caption ?? "";

  return (
    <div
      role="group"
      aria-roledescription="carrousel"
      aria-label={parkShowcase.label}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") go(index + 1);
        if (event.key === "ArrowLeft") go(index - 1);
      }}
    >
      <motion.div
        className="bg-accent-800 relative aspect-[4/3] cursor-grab overflow-hidden active:cursor-grabbing sm:aspect-[16/10]"
        style={{ touchAction: "pan-y" }}
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.12}
        onDragEnd={(_, info) => {
          if (info.offset.x < -60) go(index + 1);
          else if (info.offset.x > 60) go(index - 1);
        }}
      >
        {slides.map((slide, i) => (
          <motion.div
            key={slide.src}
            className="absolute inset-0"
            aria-hidden={i !== index}
            initial={false}
            animate={{ opacity: i === index ? 1 : 0, scale: i === index ? 1 : 1.08 }}
            transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
          >
            <Image
              src={slide.src}
              alt={slide.alt}
              fill
              draggable={false}
              sizes="(min-width: 1024px) 58vw, 100vw"
              className="object-cover select-none"
            />
          </motion.div>
        ))}

        <div className="from-abyss-950/80 pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t to-transparent" />

        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 sm:p-7">
          <div>
            <p className="font-display text-foam text-5xl leading-none font-light tabular-nums sm:text-6xl">
              {index + 1}
              <span className="text-foam/55 text-2xl sm:text-3xl">/{slides.length}</span>
            </p>
            <p className="text-foam/90 mt-2 text-sm" aria-live="polite">
              <span className="sr-only">{parkShowcase.counter(index + 1, slides.length)}. </span>
              {caption}
            </p>
          </div>
          <div className="pointer-events-auto flex gap-2">
            <button
              type="button"
              onClick={() => go(index - 1)}
              aria-label={parkShowcase.previous}
              className="bg-abyss-950/55 hover:bg-coral-400 hover:text-accent-900 grid size-12 cursor-pointer place-items-center text-white backdrop-blur-md transition-colors duration-200 active:scale-95"
            >
              <ChevronLeftIcon className="size-6" />
            </button>
            <button
              type="button"
              onClick={() => go(index + 1)}
              aria-label={parkShowcase.next}
              className="bg-abyss-950/55 hover:bg-coral-400 hover:text-accent-900 grid size-12 cursor-pointer place-items-center text-white backdrop-blur-md transition-colors duration-200 active:scale-95"
            >
              <ChevronRightIcon className="size-6" />
            </button>
          </div>
        </div>
      </motion.div>

      <div className="mt-3 flex gap-2">
        {slides.map((slide, i) => (
          <button
            key={slide.src}
            type="button"
            onClick={() => go(i)}
            aria-label={parkShowcase.goTo(i + 1)}
            aria-current={i === index}
            className="group relative h-6 flex-1 cursor-pointer"
          >
            <span className="absolute inset-x-0 top-1/2 block h-0.5 -translate-y-1/2 bg-white/20" />
            <motion.span
              className="bg-coral-400 absolute inset-x-0 top-1/2 block h-0.5 origin-left -translate-y-1/2"
              initial={false}
              animate={{ scaleX: i === index ? 1 : 0 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
