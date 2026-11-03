import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, BadgeCheck, IdCard, Lock, UserCheck } from "lucide-react";
import { groups, servicesInGroup, type Business, type Catalog } from "@/lib/data";
import { site } from "@/lib/config";
import { getPlace } from "@/lib/places";
import { popularServices, typicalPrices } from "@/lib/search";
import { getCatalog } from "@/lib/server/catalog";
import { proHref, prosHref } from "@/lib/urls";
import { Avatar } from "@/components/avatar";
import { ProCard } from "@/components/pro-card";
import { SearchPill } from "@/components/search-pill";
import { CheckLedger, businessChecks } from "@/components/verified-badges";
import { ServiceIcon } from "@/components/service-icon";
import { SetupNotice } from "@/components/setup-notice";
import { ButtonLink, EmergencyLink, chipClass, containerClass, signupPaths } from "@/components/ui";
import { HomeNotice } from "./home-notice";
import { HomeSignup } from "./home-signup";

// The home page (Workbench): the slate hero with the search and one real
// business's checks, then typical prices, new businesses, how it works, why
// you can trust them, and every service and area to browse. Only real
// LekkerFix data: sections with nothing in them are left out.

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
  { big: "Free to ask", small: "Sending a request costs nothing, always." },
  { big: "Checked by a person", small: "Every business, before it can take a request." },
  { big: "Direct", small: "Call, WhatsApp or message the business. You pay them directly." },
];

const checks = [
  { icon: IdCard, title: "Approved by a person", text: `Each business is looked at by the ${site.name} team before it appears.` },
  { icon: BadgeCheck, title: "Licences and insurance", text: "Trade registrations and liability cover are confirmed wherever the work needs them." },
  { icon: UserCheck, title: "Checks you can see", text: "Every profile shows which checks we've confirmed, and nothing we haven't." },
  { icon: Lock, title: "Your details stay private", text: "Your number and address only go to the business you choose." },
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
      <Hero featured={featuredBusiness(businesses)} />

      {!catalog.configured && (
        <div className={`${containerClass()} pt-10`}>
          <SetupNotice />
        </div>
      )}

      <TypicalPrices catalog={catalog} />

      {businesses.length > 0 && (
        <section aria-labelledby="new-title" className={`${containerClass()} pt-14 md:pt-20`}>
          <div className="flex items-end justify-between gap-4 border-b-2 border-ink pb-3">
            <h2 id="new-title" className="heading-3 md:text-[1.75rem] md:leading-tight">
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
        <h2 id="how-title" className="heading-3 border-b-2 border-ink pb-3 md:text-[1.75rem] md:leading-tight">
          How it works
        </h2>
        <ol className="grid md:grid-cols-3 md:gap-8">
          {steps.map((step, i) => (
            <li key={step.title} className="flex gap-4 border-b border-line py-5 md:block md:border-0 md:pt-6">
              <span className="grid size-10 shrink-0 place-items-center rounded-input bg-cocoa text-lg font-extrabold text-white" aria-hidden>
                {i + 1}
              </span>
              <div>
                <h3 className="heading-3 md:mt-4">{step.title}</h3>
                <p className="mt-1.5 text-ink-soft">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section id="trust" aria-labelledby="trust-title" className="mt-16 scroll-mt-28 bg-sand py-14 md:mt-24 md:py-20">
        <div className={`${containerClass()} grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-16`}>
          <div>
            <h2 id="trust-title" className="heading-2 max-w-[14em]">
              Help for your home, from people we&apos;ve checked
            </h2>
            <p className="lead mt-3 max-w-[30em] text-ink-soft">
              You&apos;re letting someone into your home. So a person at {site.name} looks at every business before it can take a
              request.
            </p>
            <dl className="mt-8 grid gap-5">
              {promises.map((p) => (
                <div key={p.big} className="border-l-4 border-brand-600 pl-4">
                  <dt className="text-xl font-bold [font-stretch:112.5%]">{p.big}</dt>
                  <dd className="mt-0.5 text-ink-soft">{p.small}</dd>
                </div>
              ))}
            </dl>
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
        </div>
      </section>

      <Browse catalog={catalog} />

      <section aria-labelledby="join-title" className={`${containerClass()} py-16 md:py-24`}>
        <div className="grid items-center gap-8 rounded-panel border border-line bg-white p-6 sm:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:gap-14">
          <div className="min-w-0">
            <h2 id="join-title" className="heading-2">
              Join {site.name}
            </h2>
            <p className="mt-3 text-lg text-ink-soft">
              Customers: keep your requests and details in one place. Businesses: plumbers, electricians, cleaners, domestic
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

// The business shown in the hero: real data only, the one with the most
// checks that has a photo of its work. None, and the hero is text only.
function featuredBusiness(businesses: Business[]) {
  const withPhoto = businesses.filter((b) => (b.cover || b.photos.length) && businessChecks(b).length >= 2);
  return withPhoto.sort((a, b) => businessChecks(b).length - businessChecks(a).length || (b.rating?.count ?? 0) - (a.rating?.count ?? 0))[0];
}

function Hero({ featured }: { featured?: Business }) {
  return (
    <section aria-labelledby="home-title" className="focus-on-dark bg-cocoa pb-12 pt-8 text-on-dark md:pb-20 md:pt-16">
      <Suspense fallback={null}>
        <HomeNotice />
      </Suspense>
      <div className={`${containerClass()} grid gap-x-14 gap-y-7 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center`}>
        <div className="min-w-0">
          <h1 id="home-title" className="heading-display max-w-[13em] text-on-dark">
            Checked local help for your home, with prices up front
          </h1>
          <p className="lead mt-4 max-w-[34em] text-on-dark-soft">
            Compare plumbers, electricians, cleaners, domestic workers, gardeners and more in {site.city} by price, photos of their
            work and what we checked.
          </p>
        </div>
        {featured && <FeaturedLedger business={featured} />}
        {/* The search gets the whole width, so its three boxes have room. */}
        <div className="min-w-0 max-lg:order-first max-lg:row-start-2 lg:col-span-2">
          <SearchPill size="lg" idPrefix="hero" />
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
            <p className="text-lg text-on-dark-soft">
              <span className="font-bold text-on-dark">Asking is free.</span> You pay the business directly.
            </p>
            <EmergencyLink onDark className="-ml-3" />
            <ButtonLink href={signupPaths.business.href} variant="on-dark-outline">
              Offer a home service? Join free
            </ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}

// One real business, its work photo and what the LekkerFix team checked:
// what the comparison is about, shown instead of claimed.
function FeaturedLedger({ business }: { business: Business }) {
  const photo = business.cover ?? business.photos[0];
  return (
    <Link
      href={proHref(business.slug)}
      className="group focus-on-light block overflow-hidden rounded-card bg-white text-ink shadow-hero focus-visible:outline-offset-4 focus-visible:[--focus-ring:var(--color-on-dark)]"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- photos come from /photos/<id>, already sized */}
      <img src={photo ?? ""} alt="" className="aspect-[16/9] w-full object-cover lg:aspect-[2/1]" />
      <div className="p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <Avatar name={business.name} color={business.color} logo={business.logo} size="size-11 text-base" />
          <p className="min-w-0 leading-snug">
            <span className="block font-bold group-hover:underline">{business.name}</span>
            <span className="block text-body-sm text-ink-soft">What we checked, in {business.base}</span>
          </p>
        </div>
        <CheckLedger business={business} className="mt-3 border-0 [&>li]:px-0 [&>li]:py-2.5" />
      </div>
    </Link>
  );
}

// The prices businesses list for the most-asked jobs, like a trade price
// list with dotted leaders. Each line opens the businesses for it.
function TypicalPrices({ catalog }: { catalog: Catalog }) {
  const rows = typicalPrices(catalog);
  if (rows.length < 2) return null;
  return (
    <section aria-labelledby="prices-title" className={`${containerClass()} pt-14 md:pt-20`}>
      <h2 id="prices-title" className="heading-3 border-b-2 border-ink pb-3 md:text-[1.75rem] md:leading-tight">
        Typical prices on {site.name}
      </h2>
      <ul className="grid md:grid-cols-2 md:gap-x-12">
        {rows.map(({ service, text }) => (
          <li key={service.slug}>
            <Link
              href={prosHref({ service: service.slug })}
              className="group flex min-h-14 items-baseline gap-2 border-b border-line py-3.5 focus-visible:outline-offset-0"
            >
              <span className="font-semibold group-hover:underline">{service.name}</span>
              <span className="min-w-6 flex-1 translate-y-[-0.3em] border-b-2 border-dotted border-control" aria-hidden />
              <span className="price font-bold">{text}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-body-sm text-ink-soft">
        The lowest prices businesses on {site.name} list for these jobs. You agree the final price with the business you choose.
      </p>
    </section>
  );
}

// The most-asked services as chips with their icons.
function PopularServices({ catalog }: { catalog: Catalog }) {
  const popular = popularServices(catalog, 10);
  if (!popular.length) return null;
  return (
    <section id="services" aria-labelledby="services-title" className={`${containerClass()} scroll-mt-28 pt-14 md:pt-20`}>
      <h2 id="services-title" className="heading-3 border-b-2 border-ink pb-3 md:text-[1.75rem] md:leading-tight">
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
      <h2 id="browse-title" className="heading-3 border-b-2 border-ink pb-3 md:text-[1.75rem] md:leading-tight">
        Browse by service
      </h2>
      <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-3 lg:grid-cols-5">
        {groups.map((g) => {
          const list = servicesInGroup(catalog, g.slug);
          if (!list.length) return null;
          return (
            <div key={g.slug} className="min-w-0">
              <h3 className="border-b-2 border-ink pb-1.5 font-bold">{g.name}</h3>
              <ul className="mt-2">
                {list.map((s) => (
                  <li key={s.slug}>
                    <Link
                      href={prosHref({ service: s.slug })}
                      className="block py-1.5 text-body-sm leading-snug text-ink hover:underline"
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
