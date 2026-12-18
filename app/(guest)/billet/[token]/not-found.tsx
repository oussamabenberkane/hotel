import { guestCopy } from "@/content/guest";
import { Button } from "@/components/ui/Button";

export default function InvalidLink() {
  return (
    <div className="mx-auto w-full max-w-xl px-4 pt-10 pb-12">
      <h1 className="font-display text-accent-800 text-[2rem] leading-tight font-medium">
        {guestCopy.invalid.title}
      </h1>
      <p className="text-ink-muted mt-3">{guestCopy.invalid.body}</p>
      <Button href="/sejour" size="lg" className="mt-6 w-full">
        {guestCopy.invalid.cta}
      </Button>
    </div>
  );
}
