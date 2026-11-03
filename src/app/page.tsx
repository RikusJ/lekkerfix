import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, BadgeCheck, IdCard, Lock, UserCheck } from "lucide-react";
import { groups, servicesInGroup, type Catalog } from "@/lib/data";
import { site } from "@/lib/config";
import { getPlace } from "@/lib/places";
import { popularServices } from "@/lib/search";
import { getCatalog } from "@/lib/server/catalog";
import { prosHref } from "@/lib/urls";
import { ProCard } from "@/components/pro-card";
import { SearchPill } from "@/components/search-pill";
import { ServiceIcon } from "@/components/service-icon";
import { SetupNotice } from "@/components/setup-notice";
import { ButtonLink, EmergencyLink, chipClass, containerClass, signupPaths } from "@/components/ui";
import { HomeNotice } from "./home-notice";
import { HomeSignup } from "./home-signup";

// The home page, like Fresha's: a big title and one search bar, then
// businesses to look at, how it works, why you can trust them, and every
// service and area to browse. Only real LekkerFix data: sections with
// nothing in them are left out.

const steps = [
  {
    title: "Search",
    text: "Say what you need, from a leaking tap to a weekly clean, with your suburb and when.",
  },
  {
    title: "Choose a business",
    text: "Compare checked local businesses by their photos, prices and reviews, and pick a service.",
  },
  {
    title: "Agree a time",
    text: "Choose the day and time of day that suits you. They accept with an estimate, agree the exact time with you, and you pay them directly.",
  },
];

const promises = [
  { big: "Free", small: "to book, always" },
  { big: "Checked", small: "every business, by a person" },
  { big: "Direct", small: "call, WhatsApp or message them" },
];

const checks = [
  { icon: IdCard, title: "Approved by a person", text: `Each business is looked at by the ${site.name} team before it appears.` },
  { icon: BadgeCheck, title: "Licences and insurance", text: "Trade registrations and liability cover are confirmed wherever the work needs them." },
  { icon: UserCheck, title: "Checks you can see", text: "Every profile shows which checks we've confirmed, and nothing we haven't." },
  { icon: Lock, title: "Your details stay private", text: "Your number and address only go to the business you book." },
];

// Suburbs to browse by, in the launch area.
const AREAS = [
  "Cape Town City Centre",
  "Sea Point",
  "Rondebosch",
  "Claremont",
  "Constantia",
  "Muizenberg",
  "Table View",
  "Durbanville",
  "Bellville",
  "Somerset West",
  "Stellenbosch",
  "Paarl",
];

export default async function Home() {
  const catalog = await getCatalog();
  const { businesses } = catalog;

  return (
    <>
      <Hero />

      {!catalog.configured && (
        <div className={`${containerClass()} pt-10`}>
          <SetupNotice />
        </div>
      )}

      {businesses.length > 0 && (
        <section aria-labelledby="new-title" className={`${containerClass()} pt-14 md:pt-20`}>
          <div className="flex items-end justify-between gap-4">
            <h2 id="new-title" className="text-2xl font-extrabold tracking-[-0.01em] md:text-[1.75rem]">
              New on {site.name}
            </h2>
            <Link href="/pros" className="link inline-flex min-h-11 shrink-0 items-center font-semibold">
              See all
            </Link>
          </div>
          {/* A row to swipe on phones, a grid of three on wide screens. */}
          <div className="-mx-4 mt-5 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3 [&::-webkit-scrollbar]:hidden">
            {businesses.slice(0, 6).map((b) => (
              <div key={b.slug} className="w-[82%] shrink-0 snap-start sm:w-auto">
                <ProCard business={b} />
              </div>
            ))}
          </div>
        </section>
      )}

      <PopularServices catalog={catalog} />

      <section id="how-it-works" aria-labelledby="how-title" className={`${containerClass()} scroll-mt-28 pt-14 md:pt-20`}>
        <h2 id="how-title" className="text-2xl font-extrabold tracking-[-0.01em] md:text-[1.75rem]">
          How it works
        </h2>
        <ol className="mt-5 grid gap-4 md:grid-cols-3">
          {steps.map((step, i) => (
            <li key={step.title} className="rounded-[20px] bg-sand p-6 md:p-7">
              <span className="grid size-10 place-items-center rounded-full bg-ink text-lg font-extrabold text-white" aria-hidden>
                {i + 1}
              </span>
              <h3 className="mt-4 text-xl font-bold">{step.title}</h3>
              <p className="mt-2 text-ink-soft">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="trust" aria-labelledby="trust-title" className={`${containerClass()} scroll-mt-28 pt-16 text-center md:pt-24`}>
        <h2 id="trust-title" className="heading-1 mx-auto max-w-[18em]">
          Help for your home, from people we&apos;ve checked
        </h2>
        <p className="lead mx-auto mt-3 max-w-[34em] text-ink-soft">
          You&apos;re letting someone into your home. So a person at {site.name} looks at every business before it can take a
          booking.
        </p>
        <ul className="mt-10 grid gap-8 sm:grid-cols-3">
          {promises.map((p) => (
            <li key={p.big}>
              <span className="block text-5xl font-extrabold tracking-[-0.03em] text-brand-600 md:text-6xl">{p.big}</span>
              <span className="mt-2 block text-lg">{p.small}</span>
            </li>
          ))}
        </ul>
        <ul className="mt-12 grid gap-4 text-left sm:grid-cols-2 lg:grid-cols-4">
          {checks.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-[20px] border border-line p-5">
              <Icon className="size-7 text-brand-600" aria-hidden />
              <h3 className="mt-3 text-lg font-bold">{title}</h3>
              <p className="mt-1 text-body-sm text-ink-soft">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <Browse catalog={catalog} />

      <section aria-labelledby="join-title" className={`${containerClass()} py-16 md:py-24`}>
        <div className="grid items-center gap-8 rounded-[28px] bg-sand p-6 sm:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:gap-14">
          <div className="min-w-0">
            <h2 id="join-title" className="heading-2">
              Join {site.name}
            </h2>
            <p className="mt-3 text-lg text-ink-soft">
              Customers: keep your bookings and details in one place. Businesses: plumbers, electricians, cleaners, domestic
              workers, gardeners and more, list your services and get booked by people nearby. Free to join, and we check
              every business before it goes live.
            </p>
            <ButtonLink href="/for-pros" variant="tertiary" className="-ml-3 mt-3" icon={<ArrowRight aria-hidden />}>
              How it works for businesses
            </ButtonLink>
          </div>
          <HomeSignup />
        </div>
      </section>
    </>
  );
}

function Hero() {
  return (
    <section
      aria-labelledby="home-title"
      className="relative overflow-hidden bg-[radial-gradient(700px_420px_at_18%_78%,rgb(255_180_138/0.45),transparent_70%),radial-gradient(820px_520px_at_82%_22%,rgb(253_232_215/0.95),transparent_70%),radial-gradient(600px_400px_at_50%_100%,rgb(249_210_180/0.5),transparent_70%)] pb-16 pt-10 md:pb-24 md:pt-20"
    >
      <Suspense fallback={null}>
        <HomeNotice />
      </Suspense>
      <div className={`${containerClass()} text-center`}>
        <h1 id="home-title" className="heading-display mx-auto max-w-[14em]">
          Book trusted home services
        </h1>
        <p className="lead mx-auto mt-4 max-w-[36em] text-ink-soft">
          Plumbers, electricians, cleaners, domestic workers, gardeners and more in {site.city}, every one checked by our team.
        </p>
        <SearchPill size="lg" idPrefix="hero" className="mx-auto mt-8 max-w-[56rem] text-left" />
        <p className="mt-6 text-lg">
          <span className="font-bold">Booking is free.</span> <span className="text-ink-soft">You pay the business directly.</span>
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4">
          <EmergencyLink />
          <Link href={signupPaths.business.href} className="inline-flex min-h-12 items-center rounded-full border border-line bg-white px-5 font-semibold transition hover:border-ink">
            Offer a home service? Join free
          </Link>
        </div>
      </div>
    </section>
  );
}

// The most-asked services as pills with their icons, like Fresha's row of
// categories.
function PopularServices({ catalog }: { catalog: Catalog }) {
  const popular = popularServices(catalog, 10);
  if (!popular.length) return null;
  return (
    <section id="services" aria-labelledby="services-title" className={`${containerClass()} scroll-mt-28 pt-14 md:pt-20`}>
      <h2 id="services-title" className="text-2xl font-extrabold tracking-[-0.01em] md:text-[1.75rem]">
        Popular services
      </h2>
      <ul className="mt-5 flex flex-wrap gap-2.5">
        {popular.map((s) => (
          <li key={s.slug}>
            <Link href={prosHref({ service: s.slug })} className={chipClass(false)}>
              <ServiceIcon icon={s.icon} className="text-brand-600" />
              {s.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Every service by group, and the suburbs, like Fresha's "Browse by city".
function Browse({ catalog }: { catalog: Catalog }) {
  const areas = AREAS.map((name) => getPlace(name)).filter((p) => p !== undefined);
  return (
    <section aria-labelledby="browse-title" className={`${containerClass()} pt-16 md:pt-24`}>
      <h2 id="browse-title" className="text-2xl font-extrabold tracking-[-0.01em] md:text-[1.75rem]">
        Browse by service
      </h2>
      <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-3 lg:grid-cols-5">
        {groups.map((g) => {
          const list = servicesInGroup(catalog, g.slug);
          if (!list.length) return null;
          return (
            <div key={g.slug} className="min-w-0">
              <h3 className="font-bold">{g.name}</h3>
              <ul className="mt-2">
                {list.map((s) => (
                  <li key={s.slug}>
                    <Link
                      href={prosHref({ service: s.slug })}
                      className="block py-1.5 text-body-sm leading-snug text-ink-soft hover:text-ink hover:underline"
                    >
                      {s.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      {areas.length > 0 && (
        <>
          <h3 className="mt-10 font-bold">Popular areas</h3>
          <ul className="mt-3 flex flex-wrap gap-2.5">
            {areas.map((p) => (
              <li key={p.name}>
                <Link href={prosHref({ location: { label: p.name, lat: p.lat, lng: p.lng } })} className={chipClass(false)}>
                  {p.name}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
