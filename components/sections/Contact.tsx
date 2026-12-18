import { site } from "@/content/site";
import { hoursRows, type HotelHours } from "@/lib/hours";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { ClockIcon, MailIcon, PhoneIcon, PinIcon } from "@/components/ui/icons";
import { Fade } from "@/components/motion/Fade";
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

export function Contact({ hours }: { hours: HotelHours }) {
  return (
    <section id="contact" aria-labelledby="contact-title" className="section-y">
      <Container>
        <SectionHeading
          id="contact-title"
          title="Nous trouver, nous joindre"
          intro="La réception répond à toute heure."
        />

        <Fade className="mt-8 grid gap-8 lg:mt-10 lg:grid-cols-2 lg:gap-12">
          <div className="grid content-start gap-6 sm:grid-cols-2">
            <address className="space-y-4 not-italic sm:col-span-2">
              <p className="flex gap-3">
                <PinIcon className="text-tide mt-1 size-6 shrink-0" />
                <span>
                  {contact.streetAddress}
                  <br />
                  {contact.postalCode} {contact.locality}, {contact.region}
                  <br />
                  {contact.country}
                </span>
              </p>
              <p className="flex gap-3">
                <PhoneIcon className="text-tide mt-1 size-6 shrink-0" />
                <a href={contact.phoneHref} className="link-slide font-medium">
                  {contact.phone}
                </a>
              </p>
              <p className="flex gap-3">
                <MailIcon className="text-tide mt-1 size-6 shrink-0" />
                <a href={`mailto:${contact.email}`} className="link-slide font-medium break-all">
                  {contact.email}
                </a>
              </p>
            </address>

            <div className="sm:col-span-2">
              <h3 className="text-foam flex items-center gap-3 font-semibold">
                <ClockIcon className="text-tide size-6" />
                Horaires
              </h3>
              <dl className="mt-3 divide-y divide-white/15 border-y border-white/15">
                {hoursRows(hours).map((row) => (
                  <div key={row.label} className="flex justify-between gap-4 py-2.5">
                    <dt className="text-mist">{row.label}</dt>
                    <dd className="text-right font-medium">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          <div>
            <div className="bg-accent-800 aspect-[4/3] w-full overflow-hidden border border-white/15">
              <iframe
                src={osmEmbedUrl}
                title={`Carte : ${site.name}, ${contact.locality}`}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="size-full border-0 [filter:invert(0.92)_hue-rotate(180deg)_saturate(0.55)_brightness(0.9)_contrast(0.95)]"
              />
            </div>
            <div className="mt-4">
              <Button
                href={contact.mapsUrl}
                variant="glass"
                target="_blank"
                rel="noopener noreferrer"
              >
                Itinéraire
                <span className="sr-only"> (s’ouvre dans un nouvel onglet)</span>
              </Button>
            </div>
          </div>
        </Fade>
      </Container>
    </section>
  );
}
