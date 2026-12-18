import { ctas, hero } from "@/content/site";
import { Fade } from "@/components/motion/Fade";
import { WordReveal } from "@/components/motion/WordReveal";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { BookingBar } from "./BookingBar";
import { HeroMedia } from "./HeroMedia";

/**
 * The one bold moment on the page. Sunset photograph edge to edge, the headline
 * set large and light low in the frame, and the booking bar resting on the
 * horizon where the photograph melts into the night.
 */
export function Hero() {
  return (
    <section
      id="top"
      aria-labelledby="hero-title"
      className="relative isolate flex min-h-[calc(100svh-4rem)] flex-col justify-end overflow-hidden xl:min-h-[calc(100svh-4.5rem)]"
    >
      <HeroMedia src={hero.image} alt={hero.imageLabel} />

      <Container className="relative pt-40 pb-8 lg:pb-12">
        <div className="grid gap-8 lg:grid-cols-[1fr_21rem] lg:items-end lg:gap-16">
          <h1
            id="hero-title"
            className="font-display text-foam max-w-[17ch] text-[2.75rem] leading-[0.98] font-light tracking-[-0.025em] text-balance sm:text-6xl lg:max-w-[18ch] lg:text-[clamp(3.5rem,5.6vw,5.5rem)]"
          >
            <WordReveal text={hero.title} delay={0.5} stagger={0.08} />
          </h1>

          <div className="max-w-md lg:pb-3">
            <Fade as="p" delay={1.25} className="text-foam/90 text-lg leading-relaxed">
              {hero.subline}
            </Fade>
            <Fade delay={1.45} className="mt-6">
              <Button href="/billets" variant="glass" size="lg">
                {ctas.secondary}
              </Button>
            </Fade>
          </div>
        </div>

        <div className="relative mt-10 lg:mt-14">
          <BookingBar />
        </div>
      </Container>
    </section>
  );
}
