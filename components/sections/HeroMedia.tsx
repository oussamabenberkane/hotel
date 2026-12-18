"use client";

import Image from "next/image";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";

/**
 * Full-bleed hero photograph. On load it settles from a slight zoom; as you
 * scroll away it drifts down more slowly than the page (parallax). The two
 * movements live on separate layers so they never fight each other.
 */
export function HeroMedia({ src, alt }: { src: string; alt: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["0%", reduce ? "0%" : "16%"]);

  return (
    <div ref={ref} className="absolute inset-0 -z-10 overflow-hidden">
      <motion.div className="absolute inset-0" style={{ y }}>
        <motion.div
          className="absolute inset-0"
          initial={{ scale: 1.16 }}
          animate={{ scale: 1 }}
          transition={{ duration: 2.8, ease: [0.16, 1, 0.3, 1] }}
        >
          <Image
            src={src}
            alt={alt}
            fill
            priority
            sizes="100vw"
            className="object-cover object-[50%_38%]"
          />
        </motion.div>
      </motion.div>
      {/* Dusk scrim: deepens toward the bottom so the headline and booking bar stay readable. */}
      <div className="absolute inset-0 bg-[linear-gradient(to_top,#0c3454_2%,rgb(12_52_84/0.9)_24%,rgb(12_52_84/0.5)_46%,rgb(12_52_84/0.08)_72%,transparent)]" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgb(7_31_54/0.5),transparent_62%)]" />
    </div>
  );
}
