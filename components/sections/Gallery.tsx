import { gallery, gallerySection } from "@/content/gallery";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { GalleryGrid } from "./GalleryGrid";

export function Gallery() {
  return (
    <section id="galerie" aria-labelledby="galerie-title" className="section-y bg-white">
      <Container>
        <Reveal>
          <SectionHeading
            id="galerie-title"
            title={gallerySection.title}
            intro={gallerySection.intro}
          />
        </Reveal>
        <Reveal className="mt-8 lg:mt-[clamp(1.25rem,4svh,2.25rem)]">
          <GalleryGrid items={gallery} />
        </Reveal>
      </Container>
    </section>
  );
}
