import { ctas } from "@/content/site";
import { roomsSection, type Room } from "@/content/rooms";
import { Container } from "@/components/ui/Container";
import { CheckIcon, UsersIcon } from "@/components/ui/icons";
import { ImageSlot, type ImageTone } from "@/components/ui/ImageSlot";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { formatDA } from "@/lib/format";
import { RequestRoomButton } from "./RequestRoomButton";

const tones: ImageTone[] = ["lagon", "sand", "lagon", "deep"];

export function Rooms({ rooms }: { rooms: Room[] }) {
  return (
    <section id="chambres" aria-labelledby="chambres-title" className="bg-sand-50 section-y">
      <Container>
        <Reveal>
          <SectionHeading
            id="chambres-title"
            title={roomsSection.title}
            intro={roomsSection.intro}
            className="xl:grid xl:max-w-none xl:grid-cols-[1.1fr_0.9fr] xl:items-end xl:gap-16 xl:[&>p]:mt-0"
          />
        </Reveal>

        <Reveal>
          <ul className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:mt-[clamp(1.25rem,4svh,2.25rem)] xl:grid-cols-4">
            {rooms.map((room, index) => (
              <li key={room.slug} className="flex flex-col">
                <ImageSlot
                  src={room.image}
                  alt={`${room.name}`}
                  label={room.imageLabel}
                  ratio="16/10"
                  tone={tones[index % tones.length]}
                  sizes="(min-width: 1280px) 25vw, (min-width: 640px) 50vw, 100vw"
                  className="xl:max-h-[19svh]"
                />
                <h3 className="font-display text-accent-800 mt-4 text-2xl font-medium">
                  {room.name}
                </h3>
                <p className="text-primary-700 mt-1 flex items-center gap-2 text-sm font-medium">
                  <UsersIcon className="size-5" />
                  {roomsSection.capacityLabel(room.capacity)}
                </p>
                <p className="text-ink-muted mt-2 text-[0.9375rem] leading-snug">
                  {room.description}
                </p>
                <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-0.5 text-sm">
                  {room.features.map((feature) => (
                    <li key={feature} className="flex items-center gap-2">
                      <CheckIcon className="text-primary-600 size-4 shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <p className="text-ink-muted mt-auto pt-4 text-sm">
                  {roomsSection.from}{" "}
                  <span className="font-display text-accent-800 text-2xl font-medium">
                    {formatDA(room.fromPrice)}
                  </span>{" "}
                  {roomsSection.perNight}
                </p>
                <div className="mt-3">
                  <RequestRoomButton slug={room.slug} label={ctas.roomRequest} />
                </div>
              </li>
            ))}
          </ul>
        </Reveal>
        <p className="text-ink-muted mt-6 text-sm">{roomsSection.priceNote}</p>
      </Container>
    </section>
  );
}
