"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import { ease, viewOnce } from "./ease";

/**
 * Images unveil like a shutter lifting while the picture settles from a slight
 * zoom. The outer box owns size and position: pass the aspect ratio and either
 * `relative` or `absolute inset-0` in `className`. The picture sits absolutely
 * inside, so give the box its height with `ratio` (a CSS aspect-ratio such as
 * "4/5") or an aspect class.
 */
export function Unveil({
  children,
  className = "",
  delay = 0,
  ratio,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  ratio?: string;
}) {
  return (
    <motion.div
      data-m
      className={`overflow-hidden ${className}`}
      style={ratio ? { aspectRatio: ratio } : undefined}
      initial={{ clipPath: "inset(0% 0% 100% 0%)" }}
      whileInView={{ clipPath: "inset(0% 0% 0% 0%)" }}
      viewport={viewOnce}
      transition={{ duration: 1.1, ease, delay }}
    >
      <motion.div
        data-m
        className="absolute inset-0"
        initial={{ scale: 1.18 }}
        whileInView={{ scale: 1 }}
        viewport={viewOnce}
        transition={{ duration: 1.7, ease, delay }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}
