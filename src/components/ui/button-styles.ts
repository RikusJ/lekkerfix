// Class names for the one button style, shared by <Button>, <ButtonLink> and
// anything else that has to look like a button (a <summary>, a plain <a>).
// Every button is a 6px-cornered rectangle with a text label (Workbench:
// precise, not pills); none is ever greyed out.

export type ButtonVariant = "primary" | "secondary" | "tertiary" | "danger" | "on-dark" | "on-dark-outline";
export type ButtonSize = "md" | "lg";

const variants: Record<ButtonVariant, string> = {
  // One per view: Ask for help, Choose a business, Create my account, Sign up.
  primary: "border-transparent bg-brand-600 text-white shadow-primary hover:bg-brand-700 active:bg-brand-800",
  secondary: "border-control bg-white text-ink hover:border-ink hover:bg-brand-50 active:bg-brand-100",
  // Text button: always underlined, still 48px tall.
  tertiary:
    "border-transparent bg-transparent text-brand-700 underline decoration-[1.5px] underline-offset-4 hover:bg-brand-50 hover:text-brand-800 active:bg-brand-100",
  danger: "border-transparent bg-alarm text-white hover:bg-alarm-ink active:bg-alarm-ink",
  // On slate (cocoa) or brand-700 surfaces, such as the header.
  "on-dark": "border-transparent bg-on-dark text-brand-700 hover:bg-white focus-visible:outline-on-dark",
  "on-dark-outline": "border-on-dark-soft bg-transparent text-on-dark hover:border-on-dark hover:bg-white/10 active:bg-white/15 focus-visible:outline-on-dark",
};

const sizes: Record<ButtonSize, string> = {
  md: "min-h-12 px-5 py-2 text-[1.0625rem]",
  lg: "min-h-14 px-7 py-3 text-lg",
};

export function buttonClass({
  variant = "primary",
  size = "md",
  block = false,
  className = "",
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  className?: string;
} = {}) {
  return [
    "inline-flex cursor-pointer items-center justify-center gap-2.5 rounded-input border-2 text-center font-bold leading-tight transition-colors",
    "[&_svg]:size-[1.375rem] [&_svg]:shrink-0",
    variants[variant],
    variant === "tertiary" ? sizes[size].replace(/\bpx-\d+\b/, "px-3") : sizes[size],
    block ? "w-full" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
}
