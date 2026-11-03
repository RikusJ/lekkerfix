import type { ComponentProps, HTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

// Static cards have a 1px hairline edge and a soft shadow, and never a
// chevron. Anything you can tap has a 2px control edge plus a chevron or a
// text cue ("See prices ›"). Tinted cards (sand, peach, leaf) have no edge.
// Corners: 8px, 12px for a panel.

type Tone = "white" | "sand" | "peach" | "leaf";
type Padding = "none" | "sm" | "md" | "lg";

const tones: Record<Tone, string> = {
  white: "border border-line bg-white shadow-card",
  sand: "bg-sand",
  peach: "bg-brand-100",
  leaf: "bg-leaf-tint",
};

const paddings: Record<Padding, string> = {
  none: "",
  sm: "p-4 sm:p-5",
  md: "p-5 sm:p-6",
  lg: "p-5 sm:p-7",
};

export function cardClass({
  tone = "white",
  padding = "md",
  panel = false,
  className = "",
}: { tone?: Tone; padding?: Padding; panel?: boolean; className?: string } = {}) {
  return [panel ? "rounded-panel" : "rounded-card", tones[tone], paddings[padding], className]
    .filter(Boolean)
    .join(" ");
}

// For a tappable card built by hand, such as an <article> whose title link
// stretches over it: put tappableCardClass on the card and cardLinkClass
// (plus data-card-link) on the link. The focus ring goes round the card.
export const tappableCardClass =
  "relative rounded-card border-2 border-control bg-white transition hover:border-ink hover:shadow-panel has-[[data-card-link]:focus-visible]:outline-3 has-[[data-card-link]:focus-visible]:outline-offset-3 has-[[data-card-link]:focus-visible]:outline-ink";
export const cardLinkClass = "after:absolute after:inset-0 after:rounded-card focus-visible:outline-none";

export function Card({
  as: Tag = "div",
  tone,
  padding,
  panel,
  className,
  children,
  ...props
}: {
  as?: "div" | "section" | "article" | "aside" | "li";
  tone?: Tone;
  padding?: Padding;
  panel?: boolean; // the bigger radius, for panels such as the search card
  className?: string;
  children: ReactNode;
} & Omit<HTMLAttributes<HTMLElement>, "className" | "children">) {
  return (
    <Tag className={cardClass({ tone, padding, panel, className })} {...props}>
      {children}
    </Tag>
  );
}

// A whole card that is one link. With `cue` ("See prices"), the cue and a
// chevron sit at the bottom; without it, a chevron sits on the right.
export function CardLink({
  href,
  cue,
  padding = "md",
  className = "",
  children,
  ...props
}: {
  href: string;
  cue?: ReactNode;
  padding?: Padding;
  className?: string;
  children: ReactNode;
} & Omit<ComponentProps<typeof Link>, "href" | "className" | "children">) {
  const frame = `group flex rounded-card border-2 border-control bg-white text-ink transition hover:border-ink hover:shadow-panel ${paddings[padding]}`;
  if (cue) {
    return (
      <Link href={href} className={`${frame} flex-col gap-1.5 ${className}`} {...props}>
        {children}
        <span className="mt-auto inline-flex items-center gap-1 pt-2 text-body-sm font-bold text-brand-700 group-hover:underline">
          {cue}
          <ChevronRight className="size-5 shrink-0" strokeWidth={2.5} aria-hidden />
        </span>
      </Link>
    );
  }
  return (
    <Link href={href} className={`${frame} items-center gap-4 ${className}`} {...props}>
      <div className="min-w-0 flex-1">{children}</div>
      <ChevronRight className="size-6 shrink-0 text-ink" strokeWidth={2.5} aria-hidden />
    </Link>
  );
}
