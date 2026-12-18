"use client";

import { MotionConfig, motion, useScroll, useTransform } from "motion/react";
import type { ReactNode } from "react";

/**
 * The page sits under one sky that darkens as you scroll: dusk blue at the
 * top, deep night by the footer. Sections stay transparent so it shows through.
 * Also switches every Motion animation to its reduced form for people who ask.
 */
function Sky() {
  const { scrollYProgress } = useScroll();
  const backgroundColor = useTransform(
    scrollYProgress,
    [0, 0.3, 1],
    ["#0c3454", "#071f36", "#04121f"],
  );
  return (
    <motion.div aria-hidden="true" className="fixed inset-0 -z-10" style={{ backgroundColor }} />
  );
}

export function LandingShell({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="on-dark text-foam relative isolate">
        <Sky />
        {children}
      </div>
    </MotionConfig>
  );
}
