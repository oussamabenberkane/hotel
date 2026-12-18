"use client";

import { motion } from "motion/react";
import { ease, viewOnce } from "./ease";

type WordRevealProps = {
  text: string;
  className?: string;
  /** Seconds before the first word starts. */
  delay?: number;
  /** Seconds between words. */
  stagger?: number;
};

/**
 * Headline that unmasks word by word: each word rises out of its own clipped
 * box. Splitting by word (not by line) keeps it correct at any width. The
 * visible copy is hidden from assistive tech and replaced by one plain string.
 */
export function WordReveal({ text, className = "", delay = 0, stagger = 0.07 }: WordRevealProps) {
  const words = text.split(" ");
  return (
    <>
      <span className="sr-only">{text}</span>
      <motion.span
        aria-hidden="true"
        className={`block ${className}`}
        initial="hidden"
        whileInView="shown"
        viewport={viewOnce}
        transition={{ staggerChildren: stagger, delayChildren: delay }}
      >
        {words.map((word, i) => (
          <span key={`${word}-${i}`}>
            <span className="-mt-[0.12em] -mb-[0.18em] inline-block overflow-hidden pt-[0.12em] pb-[0.18em] align-bottom">
              <motion.span
                data-m
                className="inline-block"
                variants={{ hidden: { y: "115%" }, shown: { y: "0%" } }}
                transition={{ duration: 0.95, ease }}
              >
                {word}
              </motion.span>
            </span>
            {i < words.length - 1 ? " " : null}
          </span>
        ))}
      </motion.span>
    </>
  );
}
