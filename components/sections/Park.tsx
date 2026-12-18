import Link from "next/link";
import { park } from "@/content/park";
import type { DayPassPrices } from "@/lib/domain/pricing";
import { ctas } from "@/content/site";
import { Button } from "@/components/ui/Button";
import { Caustics } from "@/components/ui/Caustics";
import { Container } from "@/components/ui/Container";
import { CheckIcon } from "@/components/ui/icons";
import { ImageSlot } from "@/components/ui/ImageSlot";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Wave } from "@/components/ui/Wave";
import { formatDA } from "@/lib/format";

/** The page's one bold moment: the park as a deep-water section with drifting caustic light. */
export function Park({ prices }: { prices: DayPassPrices }) {
  return (
    <section
      id="parc"
      aria-labelledby="parc-title"
      className="on-dark relative isolate overflow-hidden bg-[linear-gradient(180deg,#0a2e4d_0%,#0a4f59_100%)] text-white"
    >
      <Caustics
        soft
        className="[mask-image:linear-gradient(to_bottom,transparent,black_20%,black_80%,transparent)]"
      />
      <Wave flip className="text-sand-50 relative" />

      <Container className="relative py-10 sm:py-14 lg:py-[clamp(1.25rem,3.5svh,2.5rem)]">
        <Reveal className="grid items-start gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
          <div>
            <SectionHeading id="parc-title" tone="dark" title={park.title} intro={park.intro} />
            <ul className="mt-5 flex flex-wrap gap-2">
              {park.activities.map((activity) => (
                <li
                  key={activity}
                  className="border-primary-200/50 text-primary-100 border px-3.5 py-1 text-sm"
                >
                  {activity}
                </li>
              ))}
            </ul>

            <h3 className="font-display mt-6 text-xl font-medium lg:mt-[clamp(1rem,3.5svh,1.75rem)]">
              {park.guests.title}
            </h3>
            <ul className="mt-3 space-y-1.5 text-[0.9375rem]">
              {park.guests.items.map((item) => (
                <li key={item} className="flex gap-3">
                  <CheckIcon className="text-primary-300 mt-0.5 size-5 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6 flex flex-wrap gap-3 lg:mt-[clamp(1rem,3.5svh,1.75rem)]">
              <Button href="/billets" variant="light" size="lg">
                {ctas.secondary}
              </Button>
              <Link
                href="/reservation"
                className="inline-flex min-h-14 cursor-pointer items-center border-[1.5px] border-white/50 px-7 py-4 font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:border-white hover:bg-white/15 active:translate-y-0 active:scale-[0.98]"
              >
                {ctas.primary}
              </Link>
            </div>
          </div>

          <div>
            <ImageSlot
              src={park.image}
              label={park.imageLabel}
              alt={park.imageLabel}
              ratio="16/9"
              tone="deep"
              shape="round"
              className="lg:max-h-[24svh]"
              sizes="(min-width: 1024px) 40vw, 100vw"
            />
            <h3 className="font-display mt-6 text-xl font-medium lg:mt-[clamp(1rem,3.5svh,1.75rem)]">
              {park.public.title}
            </h3>
            <p className="text-primary-100 mt-1 text-[0.9375rem]">{park.public.intro}</p>
            <ul className="mt-3 divide-y divide-dashed divide-white/30 border-y border-dashed border-white/30">
              {park.passes.map((pass) => (
                <li key={pass.id} className="flex items-baseline justify-between gap-4 py-2.5">
                  <span>
                    <span className="block font-semibold">{pass.label}</span>
                    <span className="text-primary-100 text-sm">{pass.detail}</span>
                  </span>
                  <span className="font-display text-primary-200 text-2xl font-medium">
                    {formatDA(prices[pass.id])}
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-primary-100 mt-2 text-sm">{park.public.priceNote}</p>
          </div>
        </Reveal>
      </Container>

      <Wave className="text-sand-50 relative" />
    </section>
  );
}
