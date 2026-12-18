import Image from "next/image";
import { services, servicesSection } from "@/content/services";
import { Container } from "@/components/ui/Container";
import { Fade } from "@/components/motion/Fade";
import { Unveil } from "@/components/motion/Unveil";
import { CheckIcon } from "@/components/ui/icons";
import { ImageSlot, type ImageTone } from "@/components/ui/ImageSlot";
import { SectionHeading } from "@/components/ui/SectionHeading";

const tones: ImageTone[] = ["deep", "lagon", "sand"];

/** Restaurant, spa and events: square photos over a ruled caption, aligned in one row. */
export function Services() {
  return (
    <section id="services" aria-labelledby="services-title" className="section-y">
      <Container>
        <SectionHeading
          id="services-title"
          title={servicesSection.title}
          intro={servicesSection.intro}
        />
        <ul className="mt-12 grid gap-12 md:grid-cols-3 md:gap-8 lg:mt-16 lg:gap-12">
          {services.map((service, index) => (
            <li key={service.slug} className="group">
              {service.image ? (
                <Unveil className="relative aspect-square" delay={index * 0.12}>
                  <Image
                    src={service.image}
                    alt={service.name}
                    fill
                    sizes="(min-width: 768px) 33vw, 100vw"
                    className="object-cover transition-transform duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06] motion-reduce:transition-none"
                  />
                </Unveil>
              ) : (
                <ImageSlot
                  label={service.imageLabel}
                  ratio="1/1"
                  tone={tones[index % tones.length]}
                />
              )}
              <Fade delay={0.3 + index * 0.12} className="mt-5 border-t border-white/15 pt-5">
                <h3 className="font-display text-foam text-[1.75rem] font-light">{service.name}</h3>
                <p className="text-mist mt-2 text-[0.9375rem] leading-snug">
                  {service.description}
                </p>
                <ul className="text-foam/90 mt-4 space-y-1 text-sm">
                  {service.details.map((detail) => (
                    <li key={detail} className="flex items-center gap-2">
                      <CheckIcon className="text-tide size-4 shrink-0" />
                      {detail}
                    </li>
                  ))}
                </ul>
              </Fade>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
