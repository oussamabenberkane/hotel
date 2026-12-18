import Image from "next/image";
import { ImageIcon } from "./icons";

export type ImageShape = "rounded" | "arch" | "pill" | "round" | "square";
export type ImageTone = "lagon" | "deep" | "sand";

type ImageSlotProps = {
  /** Path under /public (e.g. "/images/hero.jpg"). Omit to render the placeholder. */
  src?: string;
  /** Alt text for the real photo. */
  alt?: string;
  /** Visible placeholder label (also its accessible name). */
  label: string;
  /** CSS aspect ratio, e.g. "4/3". Fixed so nothing shifts when the photo arrives. */
  ratio: string;
  shape?: ImageShape;
  tone?: ImageTone;
  sizes?: string;
  priority?: boolean;
  className?: string;
};

const shapes: Record<ImageShape, string> = {
  rounded: "rounded-none",
  arch: "rounded-none",
  pill: "rounded-none",
  round: "rounded-none",
  square: "rounded-none",
};

const tones: Record<ImageTone, string> = {
  lagon: "bg-[linear-gradient(165deg,#cdeff0_0%,#8bd9de_55%,#5cc4cc_100%)] text-accent-800",
  deep: "bg-[linear-gradient(165deg,#1b5586_0%,#0a6671_100%)] text-white",
  sand: "bg-[linear-gradient(165deg,#f5ede0_0%,#eadfcb_60%,#d9c8a8_100%)] text-accent-800",
};

export function ImageSlot({
  src,
  alt,
  label,
  ratio,
  shape = "rounded",
  tone = "lagon",
  sizes = "(min-width: 1024px) 40vw, 100vw",
  priority = false,
  className = "",
}: ImageSlotProps) {
  const frame = `relative w-full overflow-hidden ${shapes[shape]} ${className}`;

  if (src) {
    return (
      <div className={frame} style={{ aspectRatio: ratio }}>
        <Image
          src={src}
          alt={alt ?? label}
          fill
          sizes={sizes}
          priority={priority}
          className="object-cover"
        />
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={label}
      className={`${frame} ${tones[tone]} flex items-center justify-center`}
      style={{ aspectRatio: ratio }}
    >
      <svg
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-1/3 w-full opacity-40"
        viewBox="0 0 400 120"
        preserveAspectRatio="none"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <path d="M0 40c50 0 50 20 100 20s50-20 100-20 50 20 100 20 50-20 100-20" />
        <path d="M0 70c50 0 50 20 100 20s50-20 100-20 50 20 100 20 50-20 100-20" />
        <path d="M0 100c50 0 50 20 100 20s50-20 100-20 50 20 100 20 50-20 100-20" />
      </svg>
      <span className="relative flex max-w-[80%] flex-col items-center gap-2 text-center text-sm font-medium">
        <ImageIcon className="size-6 opacity-70" />
        {label}
      </span>
    </div>
  );
}
