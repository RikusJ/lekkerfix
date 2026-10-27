import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BadgeCheck, ChevronRight, LockKeyhole } from "lucide-react";
import { Notice, PageContainer, SignupDisc, buttonClass, signupPaths } from "@/components/ui";
import { site } from "@/lib/config";
import { getAccount } from "@/lib/server/auth";

export const metadata: Metadata = {
  title: "Sign up",
  description: `Create your free ${site.name} account: as a customer, to keep your requests and bookings in one place, or as a contractor or business, to get requests nearby.`,
};

// The choice between the two kinds of account. Each card is one link.
const cards = [
  {
    kind: "customer",
    who: "I need help at home",
    title: "Customer",
    gives: "Keep all your requests, messages and bookings in one place, on any device.",
    needs: "your name, mobile number and email.",
    fine: "Your number and address only go to the business you choose.",
    FineIcon: LockKeyhole,
    band: "bg-brand-100",
  },
  {
    kind: "business",
    who: "I offer a home service",
    title: "Contractor or Business",
    gives: "Show your prices and photos, get chosen by people nearby, and talk to them directly. Free to join.",
    needs: "your business name, main service, area and mobile number.",
    fine: "We check every business before it appears on LekkerFix.",
    FineIcon: BadgeCheck,
    band: "bg-sand",
  },
] as const;

export default function SignupPage() {
  return (
    <div data-slim-footer className="pb-14 pt-8 md:pb-20 md:pt-14">
      <Suspense>
        <AlreadySignedIn />
      </Suspense>
      <PageContainer>
        <div className="mx-auto max-w-[60rem]">
          <h1 className="heading-1 md:text-center">Create your free LekkerFix account</h1>
          <p className="lead mt-3 text-ink-soft md:text-center">Choose the one that fits you. Both are free.</p>

          <ul className="mt-8 grid gap-4 md:mt-10 md:grid-cols-2 md:gap-6">
            {cards.map((card) => (
              <li key={card.kind} className="min-w-0">
                <ChoiceCard {...card} />
              </li>
            ))}
          </ul>

          <div className="mx-auto mt-8 grid max-w-xl gap-4 md:mt-10">
            <p className="flex flex-wrap items-center gap-x-4 gap-y-3 max-sm:flex-col max-sm:items-stretch md:justify-center">
              <span>Already have an account?</span>
              <Link
                href="/login"
                data-testid="choose-login"
                className={buttonClass({ variant: "secondary", className: "sm:min-w-32" })}
              >
                Log in
              </Link>
            </p>
            <Notice tone="leaf">
              Just need help? You don&apos;t need an account to ask for help.{" "}
              <Link
                href="/request"
                className="inline-flex min-h-11 items-center font-bold underline decoration-[1.5px] underline-offset-4"
              >
                Ask for help
              </Link>
            </Notice>
          </div>
        </div>
      </PageContainer>
    </div>
  );
}

// A whole card that is one link: its name is the "Sign up as …" cue, and
// the lines above it describe it.
function ChoiceCard({ kind, who, title, gives, needs, fine, FineIcon, band }: (typeof cards)[number]) {
  const path = signupPaths[kind];
  const id = `signup-${kind}`;
  return (
    <Link
      href={path.href}
      data-testid={`choose-${kind}`}
      aria-labelledby={`${id}-cue`}
      aria-describedby={`${id}-gives ${id}-needs`}
      className="group flex h-full flex-col overflow-hidden rounded-panel border-2 border-control bg-white text-ink shadow-card transition hover:border-ink hover:shadow-panel"
    >
      {/* Side by side, both bands are as tall as a two-line title. */}
      <span className={`flex items-center gap-4 px-5 py-5 sm:gap-5 sm:px-7 sm:py-6 md:min-h-[9.375rem] ${band}`}>
        <SignupDisc kind={kind} className="size-16 rounded-[20px] sm:size-[4.25rem]" />
        <span className="min-w-0">
          <span className="block text-body-sm font-bold text-ink-soft">{who}</span>
          <span className="heading-panel mt-0.5 block">{title}</span>
        </span>
      </span>
      <span className="flex flex-1 flex-col px-5 pb-6 pt-5 sm:px-7 sm:pb-7 sm:pt-6">
        <span id={`${id}-gives`} className="block">
          {gives}
        </span>
        <span id={`${id}-needs`} className="mt-3 block text-body-sm text-ink-soft">
          <strong className="font-bold text-ink">You&apos;ll need:</strong> {needs}
        </span>
        <span className="mt-auto block pt-6">
          <Cue id={`${id}-cue`}>{path.title}</Cue>
        </span>
        <span className="mt-4 flex items-start gap-2.5 text-body-sm text-ink-soft">
          <FineIcon className="mt-0.5 size-[1.375rem] shrink-0 text-leaf" aria-hidden />
          {fine}
        </span>
      </span>
    </Link>
  );
}

// Looks like the primary button, but the whole card is the link.
function Cue({ id, children }: { id: string; children: ReactNode }) {
  return (
    <span className={buttonClass({ size: "lg", block: true, className: "group-hover:bg-brand-700" })}>
      <span id={id}>{children}</span>
      <ChevronRight strokeWidth={2.5} aria-hidden />
    </span>
  );
}

// Someone already signed in goes straight to their own area.
async function AlreadySignedIn() {
  const account = await getAccount();
  if (account) redirect("/dashboard");
  return null;
}
