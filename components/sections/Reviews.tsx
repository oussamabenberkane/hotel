import { getReviews, reviewsSection } from "@/content/reviews";
import { Container } from "@/components/ui/Container";
import { Fade } from "@/components/motion/Fade";
import { StarIcon } from "@/components/ui/icons";
import { SectionHeading } from "@/components/ui/SectionHeading";

function monthLabel(isoMonth: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${isoMonth}-01T00:00:00Z`));
}

/** Guest quotes set as ruled pull-quotes (a sun-coloured rule on the left), not as cards. */
export function Reviews() {
  const reviews = getReviews();
  if (reviews.length === 0) return null;

  return (
    <section id="avis" aria-labelledby="avis-title" className="section-y">
      <Container>
        <SectionHeading id="avis-title" title={reviewsSection.title} />
      </Container>

      {/* Swipeable row on mobile, three columns from md. */}
      <ul className="mx-auto mt-8 flex w-full max-w-7xl snap-x snap-mandatory gap-8 overflow-x-auto px-5 pb-4 sm:px-8 md:grid md:grid-cols-3 md:overflow-visible md:px-8 lg:mt-10 lg:px-12">
        {reviews.map((review, index) => (
          <Fade
            as="li"
            key={review.id}
            delay={index * 0.12}
            className="border-coral-400/70 flex w-[82%] shrink-0 snap-center flex-col border-l-2 pl-6 sm:w-[60%] md:w-auto"
          >
            <div
              className="text-coral-400 flex gap-0.5"
              role="img"
              aria-label={reviewsSection.ratingLabel(review.rating)}
            >
              {Array.from({ length: 5 }, (_, i) => (
                <StarIcon key={i} className={`size-5 ${i < review.rating ? "" : "opacity-25"}`} />
              ))}
            </div>
            <blockquote className="font-display text-foam mt-4 text-[1.5rem] leading-snug font-light">
              “{review.text}”
            </blockquote>
            <p className="text-mist mt-auto pt-6 text-sm">
              <span className="text-foam font-semibold">{review.author}</span>
              {review.origin ? `, ${review.origin}` : ""}, {monthLabel(review.date)}
            </p>
            {review.sample ? (
              <p className="text-coral-300 border-coral-400/40 mt-3 w-fit border px-3 py-1 text-xs font-semibold">
                {reviewsSection.sampleFlag}
              </p>
            ) : null}
          </Fade>
        ))}
      </ul>
    </section>
  );
}
