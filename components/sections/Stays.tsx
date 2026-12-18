import Image from "next/image";
import Link from "next/link";
import { stays, staysSection } from "@/content/landing";
import type { Room } from "@/content/rooms";
import { Container } from "@/components/ui/Container";
import { Fade } from "@/components/motion/Fade";
import { Unveil } from "@/components/motion/Unveil";
import { SectionHeading } from "@/components/ui/SectionHeading";
import type { DayPassPrices } from "@/lib/domain/pricing";
import { formatDA } from "@/lib/format";

/**
 * Three ways in, chosen by intent (a weekend for two, a family week, a day at
 * the park). Each tile is one link and shows the real starting price. The middle
 * tile sits lower so the row reads as a skyline, not a grid.
 */
export function Stays({ rooms, dayPassPrices }: { rooms: Room[]; dayPassPrices: DayPassPrices }) {
  return (
    <section id="envies" aria-labelledby="envies-title" className="section-y">
      <Container>
        <SectionHeading id="envies-title" title={staysSection.title} intro={staysSection.intro} />

        <ul className="mt-8 grid gap-6 md:grid-cols-3 md:gap-5 lg:mt-10 lg:gap-6">
          {stays.map((stay, index) => {
            const { price } = stay;
            const priceLabel =
              price.kind === "room"
                ? `${staysSection.fromRoom} ${formatDA(rooms.find((room) => room.slug === price.slug)?.fromPrice ?? 0)} ${staysSection.perNight}`
                : `${formatDA(dayPassPrices.adult)} ${staysSection.fromPass}`;
            return (
              <li key={stay.id} className={index === 1 ? "md:mt-14" : ""}>
                <Link
                  href={stay.href}
                  className="group bg-accent-800 relative block aspect-[3/4] overflow-hidden"
                >
                  <Unveil className="absolute inset-0" delay={index * 0.12}>
                    <Image
                      src={stay.image}
                      alt={stay.alt}
                      fill
                      sizes="(min-width: 768px) 33vw, 100vw"
                      className="object-cover transition-transform duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.07] motion-reduce:transition-none"
                    />
                  </Unveil>
                  <div className="from-abyss-950/90 via-abyss-950/35 absolute inset-0 bg-gradient-to-t to-transparent transition-opacity duration-500 group-hover:opacity-100" />
                  <Fade
                    delay={0.5 + index * 0.12}
                    className="absolute inset-x-0 bottom-0 p-6 sm:p-7"
                  >
                    <h3 className="font-display text-foam text-3xl leading-tight font-light">
                      {stay.title}
                    </h3>
                    <p className="text-foam/85 mt-3 max-w-[30ch] text-[0.9375rem] leading-snug">
                      {stay.text}
                    </p>
                    <p className="text-coral-300 mt-5 text-sm font-medium">{priceLabel}</p>
                    <span className="link-slide text-foam mt-3 inline-block text-[0.9375rem] font-semibold">
                      {stay.cta}
                    </span>
                  </Fade>
                  <span className="bg-coral-400 absolute inset-x-0 bottom-0 h-1 origin-left scale-x-0 transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-x-100 motion-reduce:transition-none" />
                </Link>
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}
