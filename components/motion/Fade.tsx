"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import { ease, viewOnce } from "./ease";

/**
 * Supporting text that simply fades in, a beat after the headline it belongs
 * to. Opacity only: nothing slides, so a page full of these stays calm.
 */
export function Fade({
  children,
  className = "",
  delay = 0,
  as = "div",
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: "div" | "p" | "ul" | "li";
}) {
  const Tag = motion[as];
  return (
    <Tag
      data-m
      className={className}
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={viewOnce}
      transition={{ duration: 0.9, ease, delay }}
    >
      {children}
    </Tag>
  );
}
