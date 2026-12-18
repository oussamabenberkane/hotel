import { site } from "@/content/site";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { ClockIcon, MailIcon, PhoneIcon, PinIcon } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";

const { contact } = site;

/** OpenStreetMap embed centred on the hotel, with a marker. */
const MAP_SPAN = 0.006;
const osmEmbedUrl = `https://www.openstreetmap.org/export/embed.html?${new URLSearchParams({
  bbox: [
    contact.longitude - MAP_SPAN * 1.5,
    contact.latitude - MAP_SPAN,
    contact.longitude + MAP_SPAN * 1.5,
    contact.latitude + MAP_SPAN,
  ]
    .map((n) => n.toFixed(5))
    .join(","),
  layer: "mapnik",
  marker: `${contact.latitude},${contact.longitude}`,
})}`;

export function Contact() {
  return (
    <section id="contact" aria-labelledby="contact-title" className="section-y bg-white">
      <Container>
        <Reveal>
          <SectionHeading
            id="contact-title"
            title="Nous trouver, nous joindre"
            intro="La réception répond à toute heure."
          />
        </Reveal>

        <Reveal className="mt-8 grid gap-10 lg:mt-[clamp(1.25rem,4svh,2.25rem)] lg:grid-cols-2 lg:gap-14">
          <div className="grid content-start gap-6 sm:grid-cols-2">
            <address className="space-y-4 not-italic sm:col-span-2">
              <p className="flex gap-3">
                <PinIcon className="text-primary-600 mt-1 size-6 shrink-0" />
                <span>
                  {contact.streetAddress}
                  <br />
                  {contact.postalCode} {contact.locality}, {contact.region}
                  <br />
                  {contact.country}
                </span>
              </p>
              <p className="flex gap-3">
                <PhoneIcon className="text-primary-600 mt-1 size-6 shrink-0" />
                <a href={contact.phoneHref} className="font-medium underline underline-offset-4">
                  {contact.phone}
                </a>
              </p>
              <p className="flex gap-3">
                <MailIcon className="text-primary-600 mt-1 size-6 shrink-0" />
                <a
                  href={`mailto:${contact.email}`}
                  className="font-medium break-all underline underline-offset-4"
                >
                  {contact.email}
                </a>
              </p>
            </address>

            <div className="sm:col-span-2">
              <h3 className="text-accent-800 flex items-center gap-3 font-semibold">
                <ClockIcon className="text-primary-600 size-6" />
                Horaires
              </h3>
              <dl className="divide-sand-200 border-sand-200 mt-3 divide-y border-y">
                {site.hours.map((row) => (
                  <div key={row.label} className="flex justify-between gap-4 py-2.5">
                    <dt className="text-ink-muted">{row.label}</dt>
                    <dd className="text-right font-medium">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          <div>
            <div className="bg-sand-100 aspect-[4/3] w-full overflow-hidden lg:max-h-[38svh]">
              <iframe
                src={osmEmbedUrl}
                title={`Carte : ${site.name}, ${contact.locality}`}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="size-full border-0"
              />
            </div>
            <div className="mt-4">
              <Button
                href={contact.mapsUrl}
                variant="secondary"
                target="_blank"
                rel="noopener noreferrer"
              >
                Itinéraire
                <span className="sr-only"> (s’ouvre dans un nouvel onglet)</span>
              </Button>
            </div>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
