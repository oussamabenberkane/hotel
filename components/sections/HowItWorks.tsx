"use client";

import { motion, useMotionValueEvent, useScroll, useSpring } from "motion/react";
import { useRef, useState } from "react";
import { howSection, steps } from "@/content/landing";
import { ctas } from "@/content/site";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";

/**
 * The request flow as three numbered steps (a true sequence, so numbers carry
 * meaning). A line runs down the steps and fills as you scroll; each numeral
 * turns solid the moment the line reaches it. The title stays pinned on large
 * screens while the steps pass by.
 */
export function HowItWorks() {
  const listRef = useRef<HTMLOListElement>(null);
  const [reached, setReached] = useState(0);
  const { scrollYProgress } = useScroll({ target: listRef, offset: ["start 72%", "end 62%"] });
  const fill = useSpring(scrollYProgress, { stiffness: 120, damping: 26, mass: 0.4 });

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    setReached(
      steps.reduce((count, _, i) => (v >= i / (steps.length - 1) - 0.02 ? i + 1 : count), 0),
    );
  });

  return (
    <section id="comment" aria-labelledby="comment-title" className="section-y">
      <Container className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <div className="lg:sticky lg:top-32 lg:self-start">
          <SectionHeading id="comment-title" title={howSection.title} intro={howSection.intro} />
          <div className="mt-8 flex flex-wrap gap-3">
            <Button href="/reservation" variant="sun" size="lg">
              {ctas.primary}
            </Button>
            <Button href="/billets" variant="glass" size="lg">
              {ctas.secondary}
            </Button>
          </div>
        </div>

        <ol ref={listRef} className="relative space-y-9 lg:space-y-12 lg:pt-3">
          <span
            aria-hidden="true"
            className="absolute top-7 bottom-7 left-7 w-px -translate-x-1/2 bg-white/15"
          />
          <motion.span
            aria-hidden="true"
            className="bg-coral-400 absolute top-7 bottom-7 left-7 w-px origin-top -translate-x-1/2"
            style={{ scaleY: fill }}
          />
          {steps.map((step, i) => {
            const on = reached > i;
            return (
              <li key={step.title} className="relative flex gap-6 sm:gap-8">
                <span
                  aria-hidden="true"
                  className={`font-display relative z-10 grid size-14 shrink-0 place-items-center border text-2xl font-light transition-colors duration-500 ${
                    on
                      ? "bg-coral-400 text-accent-900 border-coral-400"
                      : "bg-accent-900 text-mist border-white/25"
                  }`}
                >
                  {i + 1}
                </span>
                <div className="pt-1">
                  <h3 className="font-display text-foam text-[1.75rem] leading-tight font-light sm:text-3xl">
                    <span className="sr-only">{`Étape ${i + 1} : `}</span>
                    {step.title}
                  </h3>
                  <p className="text-mist mt-3 max-w-md text-lg leading-snug">{step.text}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </Container>
    </section>
  );
}
