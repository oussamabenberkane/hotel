"use client";

import { motion, useMotionValueEvent, useScroll, useSpring } from "motion/react";
import { useState, type ReactNode } from "react";

/**
 * Sticky header shell. It tightens and gains a hairline once you scroll, and a
 * thin line along its bottom edge fills as you read down the page. Children
 * stay server-rendered; only this frame is a client component.
 */
export function HeaderFrame({ children }: { children: ReactNode }) {
  const { scrollY, scrollYProgress } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 28, mass: 0.4 });

  useMotionValueEvent(scrollY, "change", (y) => setScrolled(y > 24));

  return (
    <header
      data-scrolled={scrolled}
      className="on-dark group bg-accent-900/80 data-[scrolled=true]:bg-accent-900/92 sticky top-0 z-40 border-b border-white/10 backdrop-blur-xl transition-colors duration-300 data-[scrolled=true]:border-white/15"
    >
      {children}
      <motion.div
        aria-hidden="true"
        className="bg-coral-400 absolute inset-x-0 -bottom-px h-0.5 origin-left"
        style={{ scaleX: progress }}
      />
    </header>
  );
}
