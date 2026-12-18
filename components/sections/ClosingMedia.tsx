"use client";

import Image from "next/image";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";

/** Background photo that drifts slowly against the scroll, and fades into the night at its top and bottom. */
export function ClosingMedia({ src, alt }: { src: string; alt: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], reduce ? ["0%", "0%"] : ["-9%", "9%"]);

  return (
    <div ref={ref} className="absolute inset-0 -z-10 overflow-hidden">
      <motion.div className="absolute inset-x-0 -inset-y-[10%]" style={{ y }}>
        <Image src={src} alt={alt} fill sizes="100vw" className="object-cover" />
      </motion.div>
      <div className="from-abyss-950 via-abyss-950/40 absolute inset-0 bg-gradient-to-t to-transparent" />
      <div className="from-accent-900/80 absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b to-transparent" />
      <div className="from-abyss-950/60 absolute inset-0 bg-gradient-to-r to-transparent" />
    </div>
  );
}
