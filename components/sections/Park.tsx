import { park } from "@/content/park";
import { parkShowcase } from "@/content/landing";
import type { DayPassPrices } from "@/lib/domain/pricing";
import { ctas, site } from "@/content/site";
import { Button } from "@/components/ui/Button";
import { Caustics } from "@/components/ui/Caustics";
import { Container } from "@/components/ui/Container";
import { Fade } from "@/components/motion/Fade";
import { CheckIcon } from "@/components/ui/icons";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Wave } from "@/components/ui/Wave";
import { formatDA } from "@/lib/format";
import { ParkShowcase } from "./ParkShowcase";

// The band's own colours. The two waves at its edges use the same values
// (text-[#0a3350] on top, text-[#0a4f59] below), so the water meets the sky without a seam.
const WATER_TOP = "#0a3350";
const WATER_BOTTOM = "#0a4f59";

/**
 * Featured highlight: the water park, as a band of lit water between two
 * moving waterlines. Photos on the left, what is included and the ticket
 * prices on the right, and four facts under the title.
 */
export function Park({ prices }: { prices: DayPassPrices }) {
  const hours = site.hours.find((row) => row.label === "Parc aquatique");
  const [hoursValue, hoursNote] = (hours?.value ?? "").split(", ");
  const cheapest = Math.min(prices.adult, prices.child);

  const facts = [
    { value: hoursValue, label: hoursNote ? `ouvert ${hoursNote}` : "horaires du parc" },
    { value: String(park.activities.length), label: parkShowcase.facts.attractions },
    { value: parkShowcase.facts.guestsValue, label: parkShowcase.facts.guests },
    {
      value: `${parkShowcase.facts.from} ${formatDA(cheapest)}`,
      label: parkShowcase.facts.fromLabel,
    },
  ];

  return (
    <section id="parc" aria-labelledby="parc-title" className="relative isolate">
      <Wave className="text-[#0a3350]" />
      <div
        className="relative overflow-hidden"
        style={{ background: `linear-gradient(180deg, ${WATER_TOP}, ${WATER_BOTTOM})` }}
      >
        <Caustics
          soft
          className="[mask-image:linear-gradient(to_bottom,transparent,black_18%,black_82%,transparent)]"
        />

        <Container className="relative py-6 lg:py-10">
          <div className="grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-end lg:gap-16">
            <SectionHeading id="parc-title" title={park.title} intro={park.intro} />
            <Fade as="ul" delay={0.3} className="grid grid-cols-2 gap-y-6">
              {facts.map((fact) => (
                <li
                  key={fact.label}
                  className="flex flex-col-reverse border-l border-white/20 pl-5"
                >
                  <span className="text-mist mt-1 text-sm">{fact.label}</span>
                  <span className="font-display text-foam text-[1.625rem] leading-tight font-light">
                    {fact.value}
                  </span>
                </li>
              ))}
            </Fade>
          </div>

          <div className="mt-8 grid gap-8 lg:mt-10 lg:grid-cols-[1.4fr_0.9fr] lg:gap-12">
            <ParkShowcase />

            <div>
              <h3 className="font-display text-foam text-2xl font-light">{park.guests.title}</h3>
              <ul className="mt-4 space-y-2.5 text-[0.9375rem]">
                {park.guests.items.map((item) => (
                  <li key={item} className="flex gap-3">
                    <CheckIcon className="text-tide mt-0.5 size-5 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <h3 className="font-display text-foam mt-9 text-2xl font-light">
                {park.public.title}
              </h3>
              <p className="text-mist mt-1 text-[0.9375rem]">{park.public.intro}</p>
              <ul className="mt-4 divide-y divide-dashed divide-white/25 border-y border-dashed border-white/25">
                {park.passes.map((pass) => (
                  <li key={pass.id} className="flex items-baseline justify-between gap-4 py-3">
                    <span>
                      <span className="block font-semibold">{pass.label}</span>
                      <span className="text-mist text-sm">{pass.detail}</span>
                    </span>
                    <span className="font-display text-coral-300 text-[1.75rem] font-light">
                      {formatDA(prices[pass.id])}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-mist mt-2 text-sm">{park.public.priceNote}</p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Button href="/billets" variant="sun" size="lg">
                  {ctas.secondary}
                </Button>
                <Button href="/reservation" variant="glass" size="lg">
                  {ctas.primary}
                </Button>
              </div>
            </div>
          </div>
        </Container>
      </div>
      <Wave flip className="text-[#0a4f59]" />
    </section>
  );
}
