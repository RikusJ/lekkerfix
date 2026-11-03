import type { Metadata } from "next";
import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  CalendarCheck,
  CircleCheck,
  Handshake,
  Hourglass,
  IdCard,
  Inbox,
  Leaf,
  ListChecks,
  Plug,
  Plus,
  ShieldCheck,
  Sparkles,
  Truck,
  UserCheck,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { site } from "@/lib/config";
import { groups } from "@/lib/data";
import { stageLabels } from "@/lib/jobs";
import type { ServiceGroup } from "@/lib/types";
import { Badge, ButtonLink, containerClass, signupPaths, type BadgeTone } from "@/components/ui";
import { ProfileExample, RequestExample } from "./mockups";

export const metadata: Metadata = {
  title: "For businesses",
  description: `List your services and prices, add photos of your work, and get chosen by customers nearby. For tradespeople, cleaners, domestic workers, gardeners and every home-service business in ${site.launchAreas}.`,
};

// The page for businesses (Workbench): the slate hero with a real-size
// example request, what you get, your page as customers compare it, how a
// job goes (with the real stage labels), the checks, every kind of service,
// joining in four steps, questions, and a slate band to finish. No motion
// beyond opening a question.

const pillars = [
  { icon: Inbox, title: "Get chosen", text: "Customers nearby compare businesses by price, photos and reviews. When they choose you, the request comes straight to you." },
  { icon: ListChecks, title: "Run it from your phone", text: "New requests, your schedule, services, prices and photos, all in one place." },
  { icon: Banknote, title: "Get paid directly", text: "You agree the price with the customer before you start, and they pay you directly. Joining is free." },
];

// How a job goes, with the same stage names customers see.
const jobSteps: { tone: BadgeTone; icon: LucideIcon; label: string; text: string }[] = [
  {
    tone: "wait",
    icon: Hourglass,
    label: "Waiting for your answer",
    text: "A customer chose you, a service and a day that suits them. You see their name, number, address and photos.",
  },
  {
    tone: "info",
    icon: Handshake,
    label: stageLabels.accepted,
    text: "Accept with an estimated day and time of day. Or turn it down with a reason, and they choose someone else.",
  },
  {
    tone: "leaf",
    icon: CalendarCheck,
    label: stageLabels.appointment,
    text: "Agree the exact time by message or phone, then set it. The customer gets a confirmation and a reminder.",
  },
  {
    tone: "outline",
    icon: CircleCheck,
    label: stageLabels.completed,
    text: "Mark the job completed when you're done. The customer confirms it and can leave a review.",
  },
];

const checks = [
  { icon: IdCard, title: "ID verified", text: "We've seen your ID." },
  { icon: BadgeCheck, title: "Licence checked", text: "Your trade registration, wherever your work needs one." },
  { icon: ShieldCheck, title: "Insured", text: "Your liability cover is confirmed." },
  { icon: UserCheck, title: "Background checked", text: "For home help, like domestic workers and cleaners, who work inside people's homes." },
];

const groupIcons: Record<ServiceGroup, LucideIcon> = {
  repairs: Wrench,
  "home-help": Sparkles,
  outdoor: Leaf,
  install: Plug,
  moving: Truck,
};

const joining = [
  { title: "Sign up", text: "Your business, main service and how far you travel." },
  { title: "Add your services", text: "Prices and photos, while we review your business." },
  { title: "Get checked", text: "We confirm your checks, then approve you." },
  { title: "Get chosen", text: "Customers nearby can now choose you." },
];

const questions = [
  {
    q: "Does it cost anything to join?",
    a: `No. Joining ${site.name} is free: create your account, add your services, and we'll review your business.`,
  },
  {
    q: "What do I need to sign up?",
    a: "Your business name, main service, area and mobile number. You can add your services and prices while we review your business.",
  },
  {
    q: "How do customers pay me?",
    a: "You agree on the price with the customer before any work starts, and they pay you directly once the work is done.",
  },
  {
    q: "Which checks do you do?",
    a: "We confirm your ID, plus your trade registration and insurance where your work needs them. Only the checks we've confirmed show on your profile.",
  },
  {
    q: "Can I turn down a request?",
    a: "Yes. Turn it down with a reason and the customer can choose another business.",
  },
];

export default function ForProsPage() {
  return (
    <>
      <section aria-labelledby="for-pros-title" className="focus-on-dark bg-cocoa pb-14 pt-10 text-on-dark md:pb-20 md:pt-16">
        <div className={`${containerClass()} grid items-center gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]`}>
          <div className="min-w-0">
            <p className="text-lg font-bold text-apricot">{site.name} for businesses</p>
            <h1 id="for-pros-title" className="heading-display mt-2 max-w-[12em] text-on-dark">
              Get chosen by customers near you
            </h1>
            <p className="lead mt-4 max-w-[32em] text-on-dark-soft">
              Show your services, prices and photos to homeowners near you, get requests straight to your phone, and
              talk to customers directly.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <ButtonLink href={signupPaths.business.href} size="lg" icon={<ArrowRight aria-hidden />} data-testid="for-pros-signup">
                {signupPaths.business.title}
              </ButtonLink>
              <ButtonLink href="#how-joining-works" variant="on-dark-outline" size="lg">
                See how joining works
              </ButtonLink>
            </div>
            <p className="mt-5 text-lg text-on-dark-soft">
              <span className="font-bold text-on-dark">Free to join.</span> Starting in {site.launchAreas}.
            </p>
          </div>
          <div className="min-w-0 focus-on-light">
            <RequestExample />
            <p className="mt-3 text-on-dark-soft">A new request, the way it reaches your phone.</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="pillars-title" className={`${containerClass()} pt-14 md:pt-20`}>
        <h2 id="pillars-title" className="heading-3 border-b-2 border-ink pb-3 md:text-[1.75rem] md:leading-tight">
          Everything you need to run your jobs
        </h2>
        <ul className="grid md:grid-cols-3 md:gap-8">
          {pillars.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4 border-b border-line py-5 md:block md:border-0 md:pt-6">
              <Icon className="mt-0.5 size-7 shrink-0 text-brand-700" strokeWidth={2.25} aria-hidden />
              <div>
                <h3 className="heading-3 md:mt-3">{title}</h3>
                <p className="mt-1.5 text-ink-soft">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="profile-title" className="mt-16 bg-sand py-14 md:mt-24 md:py-20">
        <div className={`${containerClass()} grid items-center gap-10 lg:grid-cols-2 lg:gap-16`}>
          <div className="min-w-0">
            <h2 id="profile-title" className="heading-2 max-w-[14em]">
              Your page, the way customers compare it
            </h2>
            <p className="lead mt-3 max-w-[30em] text-ink-soft">
              Customers line businesses up by price, checks and reviews before they choose. Your page shows them all three.
            </p>
            <ul className="mt-6 grid gap-4">
              {[
                "Your services with a fixed price, a starting price, an hourly rate or no set price",
                "Your logo, a cover photo and up to 12 photos of jobs you're proud of",
                "The checks we've confirmed and your reviews, on every list customers compare",
              ].map((p) => (
                <li key={p} className="border-l-4 border-brand-600 pl-4">
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <ProfileExample />
        </div>
      </section>

      <section aria-labelledby="job-title" className={`${containerClass()} pt-14 md:pt-20`}>
        <h2 id="job-title" className="heading-3 border-b-2 border-ink pb-3 md:text-[1.75rem] md:leading-tight">
          How a job goes
        </h2>
        <ol className="grid lg:grid-cols-4 lg:gap-8">
          {jobSteps.map(({ tone, icon: Icon, label, text }) => (
            <li key={label} className="border-b border-line py-5 lg:border-0 lg:pt-6">
              <Badge tone={tone} icon={<Icon aria-hidden />}>
                {label}
              </Badge>
              <p className="mt-3 text-ink-soft">{text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-ink-soft lg:mt-2">
          Before the appointment you can change your estimate or hand the job back with a reason.
        </p>
      </section>

      <section aria-labelledby="checks-title" className={`${containerClass()} grid gap-10 pt-14 md:pt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-16`}>
        <div className="min-w-0">
          <h2 id="checks-title" className="heading-2 max-w-[12em]">
            Checks customers can see
          </h2>
          <p className="lead mt-3 max-w-[30em] text-ink-soft">
            A person at {site.name} looks at every business before it goes live. Each check we confirm shows on your page,
            and nothing we haven&apos;t.
          </p>
        </div>
        <ul className="self-start divide-y divide-line rounded-card border border-line bg-white">
          {checks.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4 p-5">
              <Icon className="mt-0.5 size-7 shrink-0 text-brass" strokeWidth={2.25} aria-hidden />
              <div>
                <h3 className="text-lg font-bold">{title}</h3>
                <p className="mt-1 text-body-sm text-ink-soft">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="services-title" className={`${containerClass()} pt-14 md:pt-20`}>
        <h2 id="services-title" className="heading-3 border-b-2 border-ink pb-3 md:text-[1.75rem] md:leading-tight">
          For every home service
        </h2>
        <ul>
          {groups.map((g) => {
            const Icon = groupIcons[g.slug];
            return (
              <li key={g.slug} className="grid gap-x-8 gap-y-1 border-b border-line py-4 md:grid-cols-[16rem_minmax(0,1fr)]">
                <h3 className="flex items-center gap-3 text-lg font-bold">
                  <Icon className="size-6 shrink-0 text-brand-700" aria-hidden />
                  {g.name}
                </h3>
                <p className="text-ink-soft max-md:pl-9">{g.blurb}</p>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-ink-soft">If homeowners call someone for it, you can run it on {site.name}.</p>
      </section>

      <section id="how-joining-works" aria-labelledby="joining-title" className={`${containerClass()} scroll-mt-24 pt-14 md:pt-20`}>
        <h2 id="joining-title" className="heading-3 border-b-2 border-ink pb-3 md:text-[1.75rem] md:leading-tight">
          How joining works
        </h2>
        <ol className="grid sm:grid-cols-2 sm:gap-x-8 lg:grid-cols-4">
          {joining.map((step, i) => (
            <li key={step.title} className="flex gap-4 border-b border-line py-5 sm:block sm:border-0 sm:pt-6">
              <span className="grid size-10 shrink-0 place-items-center rounded-input bg-cocoa text-lg font-extrabold text-white" aria-hidden>
                {i + 1}
              </span>
              <div>
                <h3 className="heading-3 sm:mt-4">{step.title}</h3>
                <p className="mt-1.5 text-ink-soft">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="questions-title" className={`${containerClass("text")} py-14 md:py-20`}>
        <h2 id="questions-title" className="heading-3 border-b-2 border-ink pb-3 md:text-[1.75rem] md:leading-tight">
          Questions businesses ask
        </h2>
        <div>
          {questions.map(({ q, a }) => (
            <details key={q} className="group border-b border-line">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-bold focus-visible:outline-offset-0 [&::-webkit-details-marker]:hidden">
                {q}
                <Plus className="size-6 shrink-0 transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none" aria-hidden />
              </summary>
              <p className="pb-5 text-ink-soft">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section aria-labelledby="join-title" className="focus-on-dark bg-cocoa py-14 text-on-dark md:py-20">
        <div className={`${containerClass()} grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_auto]`}>
          <div className="min-w-0">
            <h2 id="join-title" className="heading-2 text-on-dark">
              Start getting requests
            </h2>
            <p className="lead mt-3 max-w-[32em] text-on-dark-soft">
              {site.name} is starting in {site.launchAreas}. Join free now and be one of the first businesses customers find.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <ButtonLink href={signupPaths.business.href} size="lg" icon={<ArrowRight aria-hidden />}>
              {signupPaths.business.title}
            </ButtonLink>
            <ButtonLink href="/login" variant="on-dark-outline" size="lg">
              Log in
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
