import { closing } from "@/content/landing";
import { ctas } from "@/content/site";
import { Fade } from "@/components/motion/Fade";
import { WordReveal } from "@/components/motion/WordReveal";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { ClosingMedia } from "./ClosingMedia";

/**
 * Last call before the practical details. The bay at sunset comes back, so the
 * page ends on the same warm light it opened with.
 */
export function Closing() {
  return (
    <section
      aria-labelledby="closing-title"
      className="relative isolate flex min-h-[34rem] items-end overflow-hidden lg:min-h-[40rem]"
    >
      <ClosingMedia src={closing.image} alt={closing.alt} />
      <Container className="relative py-16 lg:py-24">
        <h2
          id="closing-title"
          className="font-display text-foam max-w-[14ch] text-[2.75rem] leading-[0.98] font-light tracking-[-0.025em] text-balance sm:text-6xl lg:text-[clamp(3.5rem,6vw,6rem)]"
        >
          <WordReveal text={closing.title} />
        </h2>
        <Fade as="p" delay={0.4} className="text-foam/90 mt-6 max-w-lg text-lg">
          {closing.text}
        </Fade>
        <Fade delay={0.55} className="mt-8 flex flex-wrap gap-3">
          <Button href="/reservation" variant="sun" size="lg">
            {ctas.primary}
          </Button>
          <Button href="/billets" variant="glass" size="lg">
            {ctas.secondary}
          </Button>
        </Fade>
      </Container>
    </section>
  );
}
