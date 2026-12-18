import Image from "next/image";
import { ctas } from "@/content/site";
import { roomsSection, type Room } from "@/content/rooms";
import { Container } from "@/components/ui/Container";
import { Fade } from "@/components/motion/Fade";
import { Unveil } from "@/components/motion/Unveil";
import { CheckIcon, UsersIcon } from "@/components/ui/icons";
import { ImageSlot, type ImageTone } from "@/components/ui/ImageSlot";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { formatDA } from "@/lib/format";
import { RequestRoomButton } from "./RequestRoomButton";

const tones: ImageTone[] = ["deep", "lagon", "deep", "sand"];

/** Four room types as bare entries: photo, name, a few facts and the price. No card chrome. */
export function Rooms({ rooms }: { rooms: Room[] }) {
  return (
    <section id="chambres" aria-labelledby="chambres-title" className="section-y">
      <Container>
        <SectionHeading id="chambres-title" title={roomsSection.title} intro={roomsSection.intro} />

        <ul className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:mt-10 xl:grid-cols-4">
          {rooms.map((room, index) => (
            <li key={room.slug} className="group flex flex-col">
              {room.image ? (
                <Unveil className="relative aspect-[5/4]" delay={(index % 4) * 0.1}>
                  <Image
                    src={room.image}
                    alt={room.name}
                    fill
                    sizes="(min-width: 1280px) 25vw, (min-width: 640px) 50vw, 100vw"
                    className="object-cover transition-transform duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06] motion-reduce:transition-none"
                  />
                </Unveil>
              ) : (
                <ImageSlot label={room.imageLabel} ratio="5/4" tone={tones[index % tones.length]} />
              )}
              <Fade delay={0.25 + (index % 4) * 0.1} className="flex flex-1 flex-col">
                <h3 className="font-display text-foam mt-5 text-[1.75rem] leading-tight font-light">
                  {room.name}
                </h3>
                <p className="text-tide mt-1.5 flex items-center gap-2 text-sm font-medium">
                  <UsersIcon className="size-5" />
                  {roomsSection.capacityLabel(room.capacity)}
                </p>
                <p className="text-mist mt-3 text-[0.9375rem] leading-snug">{room.description}</p>
                <ul className="text-foam/90 mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {room.features.map((feature) => (
                    <li key={feature} className="flex items-center gap-2">
                      <CheckIcon className="text-tide size-4 shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <p className="text-mist mt-auto border-t border-white/12 pt-5 text-sm">
                  {roomsSection.from}{" "}
                  <span className="font-display text-coral-300 text-[1.75rem] font-light">
                    {formatDA(room.fromPrice)}
                  </span>{" "}
                  {roomsSection.perNight}
                </p>
                <div className="mt-4">
                  <RequestRoomButton slug={room.slug} label={ctas.roomRequest} />
                </div>
              </Fade>
            </li>
          ))}
        </ul>
        <p className="text-mist mt-10 text-sm">{roomsSection.priceNote}</p>
      </Container>
    </section>
  );
}
