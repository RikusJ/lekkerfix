import type { ReactNode } from "react";
import type { Metadata } from "next";
import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  Check,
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
import type { ServiceGroup } from "@/lib/types";
import { Badge, ButtonLink, containerClass, signupPaths } from "@/components/ui";
import { DashboardMock, ProfilePhoneMock, RequestPhoneMock } from "./mockups";

export const metadata: Metadata = {
  title: "For businesses",
  description: `List your services and prices, add photos of your work, and get chosen by customers nearby. For tradespeople, cleaners, domestic workers, gardeners and every home-service business in ${site.city}.`,
};

// Laid out like Fresha's page for businesses: a centred hero over drawings
// of the product, a tinted band of three, sections that alternate words and
// drawings, tiles for every kind of service, questions that open, and a
// glowing band to finish. Sections rise into view as you scroll
// (globals.css, .reveal), unless the visitor asked for less motion.

const pillars = [
  { icon: Inbox, title: "Get chosen", text: "Customers nearby compare businesses by price, photos and reviews. When they choose you, the request comes straight to you." },
  { icon: ListChecks, title: "Manage", text: "New requests, your schedule, services, prices and photos, all in one place on your phone." },
  { icon: Banknote, title: "Get paid directly", text: "You agree the price with the customer before you start, and they pay you directly. Joining is free." },
];

const groupIcons: Record<ServiceGroup, LucideIcon> = {
  repairs: Wrench,
  "home-help": Sparkles,
  outdoor: Leaf,
  install: Plug,
  moving: Truck,
};

const groupTones: Record<ServiceGroup, string> = {
  repairs: "from-[#f26b1d] to-[#923110]",
  "home-help": "from-[#e8a33d] to-[#b45309]",
  outdoor: "from-[#4d9e5f] to-[#14532d]",
  install: "from-[#3b82c4] to-[#1e3a8a]",
  moving: "from-[#8b6a55] to-[#2b1d14]",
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
      {/* Hero: centred, with the product rising out of a warm glow. */}
      <section aria-labelledby="for-pros-title" className="relative overflow-hidden pt-12 md:pt-20">
        <div className={`${containerClass()} text-center`}>
          <p className="rise-in text-body-sm font-bold text-brand-700">{site.name} for businesses</p>
          <h1 id="for-pros-title" className="rise-in heading-1 mx-auto mt-3 max-w-[16em] text-balance [animation-delay:80ms] md:text-[3.5rem] md:leading-[1.08]">
            Get chosen by customers near you
          </h1>
          <p className="rise-in lead mx-auto mt-5 max-w-[34em] text-ink-soft [animation-delay:160ms]">
            Show your services, prices and photos to {site.city} homeowners, get requests straight to your phone, and
            talk to customers directly. Free to join.
          </p>
          <div className="rise-in mt-8 flex flex-col items-center justify-center gap-3 [animation-delay:240ms] sm:flex-row">
            <ButtonLink href={signupPaths.business.href} size="lg" icon={<ArrowRight aria-hidden />} data-testid="for-pros-signup">
              {signupPaths.business.title}
            </ButtonLink>
            <ButtonLink href="#how-joining-works" variant="secondary" size="lg">
              See how it works
            </ButtonLink>
          </div>
        </div>

        <div className="relative mt-14 md:mt-20">
          {/* The glow: Fresha's purple, in LekkerFix orange. */}
          <div
            aria-hidden
            className="absolute inset-x-0 bottom-0 top-1/4 bg-[radial-gradient(60%_80%_at_20%_100%,rgb(242_107_29/0.55),transparent_70%),radial-gradient(55%_75%_at_80%_100%,rgb(255_180_138/0.8),transparent_70%),radial-gradient(40%_60%_at_50%_100%,rgb(180_60_11/0.35),transparent_70%)]"
          />
          <div className={`${containerClass()} relative pb-14 md:pb-24`}>
            <div className="rise-in relative mx-auto max-w-[56rem] [animation-delay:320ms]">
              <DashboardMock />
              <div className="float-slow absolute -bottom-10 -right-2 max-sm:hidden lg:-right-16">
                <RequestPhoneMock />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Three things, on a soft tinted band. */}
      <section aria-labelledby="pillars-title" className="bg-brand-50 py-16 md:py-24">
        <div className={containerClass()}>
          <div className="reveal max-w-[40em]">
            <h2 id="pillars-title" className="heading-2">
              Everything you need to run your jobs
            </h2>
            <p className="mt-3 text-lg text-ink-soft md:text-xl">Made for the phone in your pocket, not a desk you never sit at.</p>
          </div>
          <ul className="mt-10 grid gap-x-10 gap-y-8 md:grid-cols-3">
            {pillars.map(({ icon: Icon, title, text }) => (
              <li key={title} className="reveal">
                <span className="grid size-12 place-items-center rounded-2xl bg-white text-brand-700 shadow-card" aria-hidden>
                  <Icon className="size-6" />
                </span>
                <h3 className="heading-3 mt-4">{title}</h3>
                <p className="mt-2 text-ink-soft">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Feature
        id="profile-title"
        kicker="Your profile"
        title={
          <>
            A profile that <span className="text-brand-600">sells your work</span>
          </>
        }
        intro="Customers compare businesses before they choose. Give them every reason to choose you."
        points={[
          "Your services with a fixed price, a starting price, an hourly rate or no set price",
          "Your logo, a cover photo and up to 12 photos of jobs you're proud of",
          "The checks we've confirmed and your reviews, on every card customers compare",
        ]}
        art={<ProfilePhoneMock />}
      />

      <Feature
        id="requests-title"
        kicker="Requests"
        title={
          <>
            Requests <span className="text-brand-600">straight to your phone</span>
          </>
        }
        intro="When a customer chooses you, you get their name, number, address and what's wrong."
        points={[
          "Accept with an estimated day, then agree the exact time by message or phone",
          "Or turn it down with a reason, and they choose someone else",
          "Your schedule shows every appointment. Mark jobs completed when you finish",
        ]}
        art={<RequestPhoneMock />}
        flip
        tone="sand"
      />

      {/* Checks. */}
      <section aria-labelledby="checks-title" className="py-16 md:py-24">
        <div className={`${containerClass()} grid items-center gap-10 lg:grid-cols-2 lg:gap-16`}>
          <div className="reveal min-w-0">
            <h2 id="checks-title" className="heading-2">
              Checks customers can see
            </h2>
            <p className="mt-4 text-lg text-ink-soft md:text-xl">
              Our team looks at every business before it goes live. Each check we confirm shows on your profile, so
              customers know they can trust you.
            </p>
          </div>
          <ul className="reveal grid grid-cols-2 gap-3">
            {[
              { icon: IdCard, label: "ID verified" },
              { icon: BadgeCheck, label: "Licence checked" },
              { icon: ShieldCheck, label: "Insured" },
              { icon: UserCheck, label: "Background checked" },
            ].map(({ icon: Icon, label }) => (
              <li key={label} className="flex flex-col items-start gap-3 rounded-[22px] border border-line bg-white p-5 shadow-card">
                <Badge tone="leaf" icon={<Icon aria-hidden />}>
                  {label}
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Every kind of service, as tiles. */}
      <section aria-labelledby="services-title" className="bg-white py-16 md:py-24">
        <div className={containerClass()}>
          <div className="reveal text-center">
            <h2 id="services-title" className="heading-2">
              For every home service
            </h2>
            <p className="mx-auto mt-3 max-w-[32em] text-lg text-ink-soft md:text-xl">
              If homeowners call someone for it, you can run it on {site.name}.
            </p>
          </div>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {groups.map((g) => {
              const Icon = groupIcons[g.slug];
              return (
                <li
                  key={g.slug}
                  className={`reveal group relative flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-[22px] bg-gradient-to-br p-5 text-white max-lg:aspect-[16/9] ${groupTones[g.slug]}`}
                >
                  <Icon
                    aria-hidden
                    className="absolute -right-6 -top-6 size-40 opacity-20 transition-transform duration-500 group-hover:rotate-6 group-hover:scale-110"
                    strokeWidth={1.5}
                  />
                  <h3 className="text-xl font-bold leading-tight">{g.name}</h3>
                  <p className="mt-1 text-white/85">{g.blurb}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Joining, in four steps. */}
      <section id="how-joining-works" aria-labelledby="joining-title" className="scroll-mt-24 py-16 md:py-24">
        <div className={containerClass()}>
          <h2 id="joining-title" className="reveal heading-2">
            How joining works
          </h2>
          <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {joining.map((step, i) => (
              <li key={step.title} className="reveal relative rounded-[22px] bg-sand p-6">
                <span className="text-5xl font-extrabold text-brand-600">{i + 1}</span>
                <h3 className="heading-3 mt-3">{step.title}</h3>
                <p className="mt-1.5 text-ink-soft">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Questions that open, like Fresha's. */}
      <section aria-labelledby="questions-title" className="bg-white py-16 md:py-24">
        <div className={containerClass("text")}>
          <h2 id="questions-title" className="reveal heading-2 text-center">
            Questions businesses ask
          </h2>
          <div className="mt-10 space-y-3">
            {questions.map(({ q, a }) => (
              <details key={q} className="reveal group rounded-2xl bg-sand open:bg-brand-50">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-lg font-bold [&::-webkit-details-marker]:hidden">
                  {q}
                  <Plus className="size-6 shrink-0 transition-transform duration-300 group-open:rotate-45" aria-hidden />
                </summary>
                <p className="px-5 pb-5 text-ink-soft">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* The finish: a glowing band. */}
      <section
        aria-labelledby="join-title"
        className="relative overflow-hidden bg-[radial-gradient(70%_120%_at_10%_100%,#f26b1d,transparent_70%),radial-gradient(60%_120%_at_90%_0%,#ffb48a,transparent_70%),linear-gradient(120deg,#b43c0b,#923110)] py-20 text-center text-on-dark focus-on-dark md:py-28"
      >
        <div className={`${containerClass()} reveal`}>
          <h2 id="join-title" className="heading-1 text-balance">
            What are you waiting for?
          </h2>
          <p className="mx-auto mt-4 max-w-[32em] text-lg md:text-xl">
            Be one of the first businesses on {site.name} in {site.city}. Joining is free.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <ButtonLink href={signupPaths.business.href} variant="on-dark" size="lg" icon={<ArrowRight aria-hidden />}>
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

// Words on one side and a drawing on the other; `flip` swaps the sides on
// wide screens.
function Feature({
  id,
  kicker,
  title,
  intro,
  points,
  art,
  flip = false,
  tone = "white",
}: {
  id: string;
  kicker: string;
  title: ReactNode;
  intro: string;
  points: string[];
  art: ReactNode;
  flip?: boolean;
  tone?: "white" | "sand";
}) {
  return (
    <section aria-labelledby={id} className={`overflow-hidden py-16 md:py-24 ${tone === "sand" ? "bg-sand" : "bg-white"}`}>
      <div className={`${containerClass()} grid items-center gap-12 lg:grid-cols-2 lg:gap-20`}>
        <div className={`reveal min-w-0 ${flip ? "lg:order-2" : ""}`}>
          <p className="text-body-sm font-bold text-brand-700">{kicker}</p>
          <h2 id={id} className="heading-2 mt-2">
            {title}
          </h2>
          <p className="mt-4 text-lg text-ink-soft md:text-xl">{intro}</p>
          <ul className="mt-6 space-y-3">
            {points.map((p) => (
              <li key={p} className="flex items-start gap-3">
                <Check className="mt-1 size-5 shrink-0 text-brand-600" strokeWidth={2.5} aria-hidden />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="reveal relative flex justify-center">
          <div
            aria-hidden
            className="absolute inset-0 m-auto size-80 rounded-full bg-[radial-gradient(circle,rgb(255_180_138/0.7),transparent_70%)]"
          />
          <div className="float-slow relative">{art}</div>
        </div>
      </div>
    </section>
  );
}
