import { services, servicesSection } from "@/content/services";
import { Container } from "@/components/ui/Container";
import { CheckIcon } from "@/components/ui/icons";
import { ImageSlot, type ImageTone } from "@/components/ui/ImageSlot";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";

const ratios = { arch: "4/5", pill: "3/4", round: "1/1" } as const;
const tones: ImageTone[] = ["lagon", "sand", "deep"];

export function Services() {
  return (
    <section id="services" aria-labelledby="services-title" className="bg-sand-50 section-y">
      <Container>
        <Reveal>
          <SectionHeading
            id="services-title"
            title={servicesSection.title}
            intro={servicesSection.intro}
          />
        </Reveal>
        <Reveal>
          <ul className="mt-8 grid gap-10 md:grid-cols-3 md:gap-8 lg:mt-[clamp(1.25rem,4svh,2.25rem)] lg:gap-12">
            {services.map((service, index) => (
              <li key={service.slug}>
                <ImageSlot
                  src={service.image}
                  alt={service.name}
                  label={service.imageLabel}
                  ratio={ratios[service.shape]}
                  shape={service.shape}
                  tone={tones[index % tones.length]}
                  sizes="(min-width: 768px) 33vw, 100vw"
                  className="mx-auto max-w-sm md:max-w-none lg:max-h-[27svh]"
                />
                <h3 className="font-display text-accent-800 mt-5 text-2xl font-medium">
                  {service.name}
                </h3>
                <p className="text-ink-muted mt-2 text-[0.9375rem] leading-snug">
                  {service.description}
                </p>
                <ul className="mt-3 space-y-0.5 text-sm">
                  {service.details.map((detail) => (
                    <li key={detail} className="flex items-center gap-2">
                      <CheckIcon className="text-primary-600 size-4 shrink-0" />
                      {detail}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </Reveal>
      </Container>
    </section>
  );
}
