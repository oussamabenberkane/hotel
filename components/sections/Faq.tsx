import { faq, faqSection } from "@/content/faq";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { FaqAccordion } from "./FaqAccordion";

export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="bg-sand-50 section-y">
      <Container className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <Reveal>
          <SectionHeading id="faq-title" title={faqSection.title} intro={faqSection.intro} />
        </Reveal>
        <Reveal>
          <FaqAccordion items={faq} />
        </Reveal>
      </Container>
    </section>
  );
}
