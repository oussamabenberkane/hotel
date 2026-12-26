import Image from "next/image";
import { destinations } from "@/content/site";
import { Logo } from "@/components/ui/Logo";

type Destination = typeof destinations.hotel | typeof destinations.park;

function ExternalIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-[1.125rem]"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M7 17 17 7M8 7h9v9" />
    </svg>
  );
}

function Side({ data, priority }: { data: Destination; priority?: boolean }) {
  return (
    <a
      href={data.href}
      className="group/side relative isolate flex min-h-[50svh] flex-1 overflow-hidden outline-offset-[-6px] transition-[flex-grow] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-lime-400 motion-reduce:transition-none lg:min-h-svh lg:hover:flex-[1.3] lg:focus-visible:flex-[1.3]"
    >
      {/* The settle (load) and the hover zoom sit on separate layers so they never fight. */}
      <div className="gate-settle absolute inset-0 -z-10">
        <Image
          src={data.image}
          alt={data.imageAlt}
          fill
          priority={priority}
          sizes="(min-width: 1024px) 55vw, 100vw"
          className="object-cover transition-transform duration-[1600ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/side:scale-[1.05] group-focus-visible/side:scale-[1.05] motion-reduce:transition-none"
        />
      </div>
      {/* Deep at the foot for the type, open above so the photograph stays bright. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgb(4_18_31/0.92)_4%,rgb(4_18_31/0.55)_34%,rgb(4_18_31/0)_66%)]"
      />

      <div className="gate-rise relative mt-auto flex w-full flex-col items-start gap-3 p-6 sm:p-10 lg:p-14 xl:p-20">
        <h2 className="font-display text-foam text-[2.75rem] leading-[0.98] font-light tracking-[-0.03em] text-balance sm:text-6xl lg:text-[clamp(3.5rem,6vw,6.5rem)]">
          {data.name}
        </h2>
        <p className="text-foam/90 max-w-[34ch] text-base leading-relaxed sm:text-lg">
          {data.text}
        </p>
        <span className="border-foam/60 text-foam group-hover/side:text-accent-900 group-focus-visible/side:text-accent-900 mt-3 inline-flex min-h-12 items-center gap-2.5 border bg-white/[0.06] px-6 text-base font-semibold backdrop-blur-sm transition-colors duration-300 group-hover/side:border-lime-400 group-hover/side:bg-lime-400 group-focus-visible/side:border-lime-400 group-focus-visible/side:bg-lime-400 motion-reduce:transition-none">
          {data.cta}
          {data.external ? (
            <>
              <ExternalIcon />
              <span className="sr-only">(ouvre le site du parc aquatique)</span>
            </>
          ) : null}
        </span>
      </div>
    </a>
  );
}

/**
 * Entry page. Two full-height photographs, the hotel and the park, split down the middle
 * (stacked on phones). Hover or focus widens the side you are on. The hotel stays on this
 * site; the park is its own site.
 */
export function DestinationChooser() {
  return (
    <div className="bg-abyss-950 on-dark relative isolate min-h-svh">
      <header className="gate-fade pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col items-center gap-3 bg-[linear-gradient(to_bottom,rgb(4_18_31/0.75),transparent)] px-5 pt-6 pb-14 text-center sm:pt-8">
        <Logo tone="light" />
        <h1 className="text-foam/95 text-base font-medium text-balance sm:text-lg">
          {destinations.title}
        </h1>
      </header>

      <main id="contenu" className="flex min-h-svh flex-col gap-px lg:flex-row">
        <Side data={destinations.hotel} priority />
        <Side data={destinations.park} priority />
      </main>
    </div>
  );
}
