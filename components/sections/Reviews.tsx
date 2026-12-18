import { getReviews, reviewsSection } from "@/content/reviews";
import { Container } from "@/components/ui/Container";
import { StarIcon } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";

function monthLabel(isoMonth: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${isoMonth}-01T00:00:00Z`));
}

export function Reviews() {
  const reviews = getReviews();
  if (reviews.length === 0) return null;

  return (
    <section id="avis" aria-labelledby="avis-title" className="bg-primary-50 section-y">
      <Container>
        <Reveal>
          <SectionHeading id="avis-title" title={reviewsSection.title} />
        </Reveal>
      </Container>

      <Reveal>
        {/* Swipeable row on mobile, three columns from md. */}
        <ul className="mx-auto mt-8 flex w-full max-w-7xl snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-4 sm:px-8 md:grid md:grid-cols-3 md:overflow-visible md:px-8 lg:px-12">
          {reviews.map((review) => (
            <li
              key={review.id}
              className="flex w-[82%] shrink-0 snap-center flex-col bg-white p-6 sm:w-[60%] md:w-auto"
            >
              <div
                className="flex gap-0.5 text-[#b7791f]"
                role="img"
                aria-label={reviewsSection.ratingLabel(review.rating)}
              >
                {Array.from({ length: 5 }, (_, i) => (
                  <StarIcon
                    key={i}
                    className={`size-5 ${i < review.rating ? "" : "text-sand-300"}`}
                  />
                ))}
              </div>
              <blockquote className="font-display text-accent-800 mt-4 text-xl leading-snug">
                “{review.text}”
              </blockquote>
              <p className="text-ink-muted mt-auto pt-5 text-sm">
                <span className="text-ink font-semibold">{review.author}</span>
                {review.origin ? `, ${review.origin}` : ""} · {monthLabel(review.date)}
              </p>
              {review.sample ? (
                <p className="bg-sand-100 text-accent-800 mt-3 w-fit px-3 py-1 text-xs font-semibold">
                  {reviewsSection.sampleFlag}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}
