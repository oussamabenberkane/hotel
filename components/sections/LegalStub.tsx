import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { HOTEL_HOME } from "@/content/site";

/** TODO: replace with the hotel's real legal text before launch. */
export function LegalStub({ title }: { title: string }) {
  return (
    <Container className="py-16 sm:py-24">
      <h1 className="font-display text-accent-800 text-4xl font-medium sm:text-5xl">{title}</h1>
      <p className="text-ink-muted mt-5 max-w-prose text-lg">
        Cette page sera complétée avant la mise en ligne. Elle présentera les informations légales
        de l’établissement.
      </p>
      <div className="mt-10">
        <Button href={HOTEL_HOME} variant="secondary">
          Retour à l’accueil
        </Button>
      </div>
    </Container>
  );
}
