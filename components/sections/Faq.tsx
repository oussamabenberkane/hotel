import { buildFaq, faqSection } from "@/content/faq";
import type { HotelHours } from "@/lib/hours";
import { Container } from "@/components/ui/Container";
import { Fade } from "@/components/motion/Fade";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { FaqAccordion } from "./FaqAccordion";

export function Faq({ hours }: { hours: HotelHours }) {
  return (
    <section id="faq" aria-labelledby="faq-title" className="section-y">
      <Container className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24">
        <SectionHeading id="faq-title" title={faqSection.title} intro={faqSection.intro} />
        <Fade delay={0.2}>
          <FaqAccordion items={buildFaq(hours)} />
        </Fade>
      </Container>
    </section>
  );
}
