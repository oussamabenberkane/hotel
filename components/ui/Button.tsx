import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "light" | "ghost" | "sun" | "glass";
type Size = "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 font-semibold leading-none whitespace-nowrap cursor-pointer transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-lg active:translate-y-0 active:scale-[0.98] active:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:active:scale-100";

const variants: Record<Variant, string> = {
  primary: "bg-primary-600 text-white hover:bg-primary-700 active:bg-primary-800",
  secondary:
    "border-[1.5px] border-accent-800 text-accent-800 hover:bg-accent-800 hover:text-white",
  light: "bg-white text-accent-800 hover:bg-primary-100",
  ghost: "text-accent-800 hover:bg-primary-100",
  /* Night palette. "sun" is the one filled call to action; a light sweep crosses it on hover. */
  sun: "relative overflow-hidden bg-coral-400 text-accent-900 hover:bg-coral-300 hover:shadow-[0_14px_34px_-12px_rgb(255_107_138/0.6)] before:pointer-events-none before:absolute before:inset-y-0 before:-left-1/2 before:w-1/3 before:-skew-x-12 before:-translate-x-full before:bg-white/45 before:opacity-0 hover:before:translate-x-[520%] hover:before:opacity-100 before:transition-[transform,opacity] before:duration-700 motion-reduce:before:hidden",
  glass:
    "border border-white/35 bg-white/[0.04] text-foam backdrop-blur-sm hover:border-white/80 hover:bg-white/12",
};

const sizes: Record<Size, string> = {
  md: "min-h-11 px-5 py-3 text-[0.9375rem]",
  lg: "min-h-14 px-7 py-4 text-base",
};

export function buttonClasses(variant: Variant = "primary", size: Size = "md", extra = "") {
  return `${base} ${variants[variant]} ${sizes[size]} ${extra}`.trim();
}

type CommonProps = { variant?: Variant; size?: Size; className?: string; children: ReactNode };

type LinkButtonProps = CommonProps & { href: string } & Omit<
    AnchorHTMLAttributes<HTMLAnchorElement>,
    "href" | "className" | "children"
  >;
type NativeButtonProps = CommonProps & { href?: undefined } & Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    "className" | "children"
  >;

export function Button(props: LinkButtonProps | NativeButtonProps) {
  const { variant = "primary", size = "md", className = "", children, ...rest } = props;
  const classes = buttonClasses(variant, size, className);

  if ("href" in rest && rest.href !== undefined) {
    const { href, ...anchorRest } = rest as Omit<LinkButtonProps, keyof CommonProps>;
    if (href.startsWith("/") && !href.startsWith("//")) {
      return (
        <Link href={href} className={classes} {...anchorRest}>
          {children}
        </Link>
      );
    }
    return (
      <a href={href} className={classes} {...anchorRest}>
        {children}
      </a>
    );
  }

  const { type = "button", ...buttonRest } = rest as Omit<NativeButtonProps, keyof CommonProps>;
  return (
    <button type={type} className={classes} {...buttonRest}>
      {children}
    </button>
  );
}
