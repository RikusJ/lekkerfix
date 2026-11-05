import type { ReactNode } from "react";
import Link from "next/link";
import { CircleCheck, Siren } from "lucide-react";
import { requestHref } from "@/lib/urls";

// Page building blocks: the container, sections and their headings, and two
// lines that recur on customer pages.

type Width = "wide" | "text" | "form";

const widths: Record<Width, string> = {
  wide: "max-w-[1312px]", // every page and the header
  text: "max-w-[44rem]", // reading pages, about 68 characters a line
  form: "max-w-xl", // one-column forms
};

// 16px gutters on a phone, 24 on a tablet, 40 on a desktop.
export function containerClass(width: Width = "wide") {
  return `mx-auto w-full px-4 sm:px-6 lg:px-10 ${widths[width]}`;
}

export function PageContainer({
  width = "wide",
  className = "",
  children,
}: {
  width?: Width;
  className?: string;
  children: ReactNode;
}) {
  return <div className={`${containerClass(width)} ${className}`}>{children}</div>;
}

type SectionTone = "canvas" | "white" | "sand" | "ember" | "cocoa";

const sectionTones: Record<SectionTone, string> = {
  canvas: "",
  white: "bg-white",
  sand: "bg-sand",
  ember: "bg-brand-700 text-on-dark focus-on-dark", // the blue band
  cocoa: "bg-navy text-on-dark focus-on-dark", // navy
};

// A full-width band with the page container inside: 64px top and bottom on
// a phone, 96px on a desktop (size "sm": 40 and 64).
export function Section({
  id,
  tone = "canvas",
  size = "md",
  width = "wide",
  labelledBy,
  className = "",
  children,
}: {
  id?: string;
  tone?: SectionTone;
  size?: "sm" | "md";
  width?: Width;
  labelledBy?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={`scroll-mt-24 ${size === "md" ? "py-16 md:py-24" : "py-10 md:py-16"} ${sectionTones[tone]} ${className}`}
    >
      <div className={containerClass(width)}>{children}</div>
    </section>
  );
}

// A section's H2 with an optional line under it and an action on the right
// (below on a phone).
export function SectionHeader({
  title,
  intro,
  action,
  id,
  className = "",
}: {
  title: ReactNode;
  intro?: ReactNode;
  action?: ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    <div className={`mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 md:mb-9 ${className}`}>
      <div className="min-w-0 max-w-[36em]">
        <h2 id={id} className="heading-2">
          {title}
        </h2>
        {intro && <p className="mt-2.5 text-lg text-ink-soft md:text-xl">{intro}</p>}
      </div>
      {action}
    </div>
  );
}

// Under the hero's "Ask for help" button (and the request form's start).
export function TrustLine({ className = "", children }: { className?: string; children?: ReactNode }) {
  return (
    <p className={`flex items-start gap-2.5 text-body-sm font-medium text-ink-soft ${className}`}>
      <CircleCheck className="mt-0.5 size-[1.375rem] shrink-0 text-leaf" aria-hidden />
      <span>{children ?? "Free to ask. No account needed. Your details go only to the business you choose."}</span>
    </p>
  );
}

// The red text link to the emergency request form. Never a filled red button
// next to the main action; that is only for inside the emergency flow.
// onDark: on the slate hero, in a light red with white words.
export function EmergencyLink({
  href = requestHref({ urgency: "emergency" }),
  onDark = false,
  className = "",
  children,
}: {
  href?: string;
  onDark?: boolean;
  className?: string;
  children?: ReactNode; // replaces "Burst pipe or no power?"
}) {
  return (
    <Link
      href={href}
      className={`inline-flex min-h-12 items-start gap-2.5 rounded-input py-[11px] pl-3 pr-4 text-lg font-bold leading-[1.625rem] transition ${
        onDark ? "text-alarm-on-dark hover:bg-white/10" : "text-alarm hover:bg-alarm-tint"
      } ${className}`}
    >
      <Siren className="mt-px size-6 shrink-0" aria-hidden />
      <span>
        <span className={`font-medium ${onDark ? "text-on-dark" : "text-ink"}`}>{children ?? "Burst pipe or no power?"}</span>{" "}
        <span className="whitespace-nowrap underline decoration-[1.5px] underline-offset-4">Get emergency help</span>
      </span>
    </Link>
  );
}
