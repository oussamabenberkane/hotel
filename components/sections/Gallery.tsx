import { gallery, gallerySection } from "@/content/gallery";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { GalleryGrid } from "./GalleryGrid";

export function Gallery() {
  return (
    <section id="galerie" aria-labelledby="galerie-title" className="section-y">
      <Container>
        <SectionHeading
          id="galerie-title"
          title={gallerySection.title}
          intro={gallerySection.intro}
        />
        <div className="mt-8 lg:mt-10">
          <GalleryGrid items={gallery} />
        </div>
      </Container>
    </section>
  );
}
