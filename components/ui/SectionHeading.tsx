import type { ReactNode } from "react";
import { Fade } from "@/components/motion/Fade";
import { WordReveal } from "@/components/motion/WordReveal";

/**
 * Section title in the night palette. The title unmasks word by word and the
 * lead sentence fades in just after it. Left aligned, never centered.
 */
export function SectionHeading({
  id,
  title,
  intro,
  className = "",
}: {
  id: string;
  title: string;
  intro?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`max-w-3xl ${className}`}>
      <h2
        id={id}
        className="font-display text-foam text-[2.125rem] leading-[1.04] font-light tracking-[-0.015em] text-balance sm:text-5xl lg:text-[clamp(2.75rem,4.6vw,4rem)]"
      >
        <WordReveal text={title} />
      </h2>
      {intro ? (
        <Fade as="p" delay={0.35} className="text-mist mt-5 max-w-xl text-lg text-pretty">
          {intro}
        </Fade>
      ) : null}
    </div>
  );
}
