import { ctas, hero } from "@/content/site";
import { Button } from "@/components/ui/Button";
import { Caustics } from "@/components/ui/Caustics";
import { Container } from "@/components/ui/Container";
import { ImageSlot } from "@/components/ui/ImageSlot";
import { Wave } from "@/components/ui/Wave";
import { BookingBar } from "./BookingBar";

export function Hero() {
  return (
    <section
      id="top"
      aria-labelledby="hero-title"
      className="relative isolate overflow-hidden bg-[linear-gradient(180deg,#86d6dc_0%,#b9e9ec_45%,#d9f4f5_100%)]"
    >
      <Caustics className="[mask-image:linear-gradient(to_bottom,black_30%,transparent_95%)]" />

      <Container className="relative pt-8 sm:pt-10 lg:pt-[clamp(1.5rem,5svh,3rem)]">
        <div className="grid items-center gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:gap-12">
          <div>
            <h1
              id="hero-title"
              className="font-display text-accent-800 max-w-[16ch] text-[2.5rem] leading-[1.02] font-medium tracking-[-0.02em] text-balance sm:text-6xl lg:max-w-[19ch] lg:text-[clamp(2.75rem,7.4svh,4.25rem)]"
            >
              {hero.title}
            </h1>
            <p className="text-accent-800 mt-4 max-w-[34rem] text-lg leading-relaxed lg:mt-5">
              {hero.subline}
            </p>
            <div className="mt-6 lg:mt-7">
              <Button href="/billets" variant="secondary" size="lg">
                {ctas.secondary}
              </Button>
            </div>
          </div>

          <ImageSlot
            src={hero.image}
            label={hero.imageLabel}
            alt={hero.imageLabel}
            ratio="var(--hero-ratio)"
            className="[--hero-ratio:4/3] sm:[--hero-ratio:16/10] lg:ml-auto lg:max-h-[clamp(240px,38svh,440px)] lg:[--hero-ratio:4/5]"
            shape="arch"
            tone="lagon"
            priority
            sizes="(min-width: 1024px) 38vw, 100vw"
          />
        </div>

        <div className="relative mt-8 lg:mt-[clamp(1.25rem,4svh,2.5rem)]">
          <BookingBar />
        </div>
      </Container>

      <div className="mt-8 lg:mt-[clamp(1rem,3svh,2rem)]">
        <Wave className="text-sand-50" />
      </div>
    </section>
  );
}
