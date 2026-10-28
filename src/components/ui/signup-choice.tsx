import Link from "next/link";
import { ChevronRight, House, Wrench } from "lucide-react";
import { ButtonLink } from "./button";
import { Notice } from "./notice";

// The two ways to sign up. They look the same everywhere, on the website
// and in the app: the customer with a house on an orange disc, the business
// with a wrench on a cocoa disc.

export const signupPaths = {
  customer: {
    href: "/signup/customer",
    title: "Sign up as a Customer",
    line: "I need help at home. Choose a business and keep my requests in one place.",
  },
  business: {
    href: "/signup/business",
    title: "Sign up as a Contractor or Business",
    line: "I offer a home service. Show my prices and photos, and get chosen. Free to join.",
  },
} as const;

type Kind = keyof typeof signupPaths;

export function SignupDisc({ kind, className = "size-12 rounded-[15px] sm:size-14 sm:rounded-[18px]" }: { kind: Kind; className?: string }) {
  const Icon = kind === "customer" ? House : Wrench;
  return (
    <span
      className={`grid shrink-0 place-items-center ${kind === "customer" ? "bg-brand-600 text-white" : "bg-cocoa text-apricot"} ${className}`}
      aria-hidden
    >
      <Icon className="size-[55%]" strokeWidth={2} />
    </span>
  );
}

function ChoiceRow({ kind, href, compact }: { kind: Kind; href: string; compact: boolean }) {
  const path = signupPaths[kind];
  return (
    <Link
      href={href}
      data-testid={`choose-${kind}`}
      className={`flex items-center gap-3 rounded-card border-2 border-control text-ink transition hover:border-ink hover:shadow-card sm:gap-4 ${
        kind === "customer" ? "bg-brand-50" : "bg-white"
      } ${compact ? "min-h-[4.5rem] px-3.5 py-3" : "min-h-24 py-4 pl-3.5 pr-3 sm:pl-[18px] sm:pr-4"}`}
    >
      <SignupDisc kind={kind} className={compact ? "size-11 rounded-[14px]" : undefined} />
      <span className="min-w-0 flex-1">
        <span className={`block font-extrabold leading-tight ${compact ? "text-lg" : "text-[1.1875rem] sm:text-xl"}`}>
          {path.title}
        </span>
        {!compact && <span className="mt-1 block text-body-sm text-ink-soft">{path.line}</span>}
      </span>
      <span
        className={`grid shrink-0 place-items-center rounded-full ${
          compact ? "size-6" : "size-6 md:size-10 md:border-[1.5px] md:border-control md:bg-white"
        }`}
        aria-hidden
      >
        <ChevronRight className="size-[1.375rem]" strokeWidth={2.5} />
      </span>
    </Link>
  );
}

function LogInLine() {
  return (
    <p className="mt-3 flex flex-wrap items-center gap-x-1 text-ink-soft">
      Already have an account?
      <Link href="/login" data-testid="choose-login" className="link inline-flex min-h-12 items-center px-1.5">
        Log in
      </Link>
    </p>
  );
}

// variant:
//   panel   the home page panel: a heading, the two rows with a line each,
//           "Already have an account? Log in" and the no-account note. On a
//           phone it sheds its card and sits on the page.
//   compact the two rows without the lines, side by side from 640px. For
//           the log-in page, the end of a request, empty states.
//   menu    two full-width buttons, for the phone menu.
// The hrefs can carry a query, such as /signup/customer?job=<id>.
export function SignupChoice({
  variant = "panel",
  title = "Choose your free account",
  kicker = "New to LekkerFix?",
  headingLevel = 2,
  headingId = "signup-choice-title",
  customerHref = signupPaths.customer.href,
  businessHref = signupPaths.business.href,
  showLogin = variant !== "menu",
  showNote = variant === "panel",
  className = "",
}: {
  variant?: "panel" | "compact" | "menu";
  title?: string;
  kicker?: string | null;
  headingLevel?: 2 | 3;
  headingId?: string;
  customerHref?: string;
  businessHref?: string;
  showLogin?: boolean;
  showNote?: boolean;
  className?: string;
}) {
  if (variant === "menu") {
    return (
      <div className={`grid gap-3 ${className}`}>
        <ButtonLink href={customerHref} size="lg" block iconStart={<House aria-hidden />} data-testid="menu-signup-customer">
          {signupPaths.customer.title}
        </ButtonLink>
        <ButtonLink href={businessHref} size="lg" block iconStart={<Wrench aria-hidden />} data-testid="menu-signup-business">
          {signupPaths.business.title}
        </ButtonLink>
      </div>
    );
  }

  if (variant === "compact") {
    return (
      <div className={className}>
        <div className="grid gap-3 sm:grid-cols-2">
          <ChoiceRow kind="customer" href={customerHref} compact />
          <ChoiceRow kind="business" href={businessHref} compact />
        </div>
        {showLogin && <LogInLine />}
        {showNote && (
          <Notice tone="leaf" className="mt-2">
            You don&apos;t need an account to ask for help.
          </Notice>
        )}
      </div>
    );
  }

  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <section
      aria-labelledby={headingId}
      className={`md:rounded-panel md:border md:border-line md:bg-white md:p-7 md:shadow-panel ${className}`}
    >
      {kicker && <p className="text-body-sm font-bold text-brand-700">{kicker}</p>}
      <Heading id={headingId} className="heading-panel mb-4 mt-1 md:mb-5">
        {title}
      </Heading>
      <div className="grid gap-3">
        <ChoiceRow kind="customer" href={customerHref} compact={false} />
        <ChoiceRow kind="business" href={businessHref} compact={false} />
      </div>
      {showLogin && <LogInLine />}
      {showNote && (
        <Notice tone="leaf" className="mt-2">
          You don&apos;t need an account to ask for help.
        </Notice>
      )}
    </section>
  );
}
