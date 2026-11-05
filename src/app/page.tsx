import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  BadgeX,
  Camera,
  CircleCheck,
  IdCard,
  ListChecks,
  MessageSquareText,
  ShieldCheck,
  Star,
  Tags,
  UserCheck,
} from "lucide-react";
import { groups, servicesInGroup, type Business, type Catalog } from "@/lib/data";
import { formatMoney, site } from "@/lib/config";
import { getPlace } from "@/lib/places";
import { popularServices, typicalPrices } from "@/lib/search";
import { getCatalog } from "@/lib/server/catalog";
import { proHref, prosHref } from "@/lib/urls";
import { Avatar } from "@/components/avatar";
import { ProCard } from "@/components/pro-card";
import { SearchPill } from "@/components/search-pill";
import { VerifiedBadges, businessChecks } from "@/components/verified-badges";
import { ServiceIcon } from "@/components/service-icon";
import { SetupNotice } from "@/components/setup-notice";
import { ButtonLink, EmergencyLink, chipClass, containerClass, signupPaths, tappableCardClass } from "@/components/ui";
import { HomeNotice } from "./home-notice";
import { HomeAccountAction } from "./home-signup";

// The home page (Premium Marketplace): the navy hero with the big search and
// one real business, then popular services with their lowest prices, checked
// businesses, what LekkerFix checks and doesn't do, how it works, every
// service and area to browse, and a way in for customers and for businesses.
// Only real LekkerFix data and the businesses' own photos: sections with
// nothing in them are left out.

const steps = [
  {
    title: "Compare",
    text: "Search for what you need and compare checked businesses near you by price, photos of their work and reviews.",
  },
  {
    title: "Send a request",
    text: "Choose a service, the day and time of day that suit you, and add photos. It's free, with or without an account.",
  },
  {
    title: "Agree the time",
    text: "The business accepts with an estimated day, then agrees the exact time with you. You pay them directly.",
  },
];

// The strip under the hero search.
const promises = [
  { icon: ShieldCheck, text: "Every business checked by a person" },
  { icon: CircleCheck, text: "Asking is free" },
  { icon: Banknote, text: "You pay the business directly" },
];

// What the LekkerFix team checks, and what it leaves to you and the business.
const weCheck = [
  { icon: IdCard, title: "ID", text: "Who owns the business, before it's approved." },
  { icon: BadgeCheck, title: "Licence or registration", text: "Where the trade needs one, like electricians and plumbers." },
  { icon: ShieldCheck, title: "Insurance", text: "When the business has liability cover." },
  { icon: UserCheck, title: "Background check", text: "For people who work inside your home, like domestic workers and cleaners." },
];

const weDont = [
  { title: "Do the work", text: "The business does the job and agrees the details with you." },
  { title: "Set the prices", text: "Businesses list their own. You agree the final price before work starts." },
  { title: "Take your money", text: "You pay the business directly." },
  { title: "Share your details around", text: "Your number and address only go to the business you choose." },
];

const onEveryProfile = [
  { icon: ListChecks, text: "The checks we confirmed" },
  { icon: Tags, text: "Prices for each service" },
  { icon: Camera, text: "Photos of their work" },
  { icon: MessageSquareText, text: "Reviews after finished jobs" },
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

// The space above each section after the hero.
const sectionTop = "pt-16 md:pt-24";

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

      <PopularServices catalog={catalog} />

      <CheckedBusinesses businesses={businesses} />

      <Trust />

      <section id="how-it-works" aria-labelledby="how-title" className={`${containerClass()} scroll-mt-28 ${sectionTop}`}>
        <h2 id="how-title" className="heading-2">
          How it works
        </h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-3 md:gap-6">
          {steps.map((step, i) => (
            <li key={step.title} className="rounded-card border border-line bg-white p-6 shadow-card">
              <span className="grid size-10 place-items-center rounded-input bg-navy text-lg font-extrabold text-sun" aria-hidden>
                {i + 1}
              </span>
              <h3 className="heading-3 mt-4">{step.title}</h3>
              <p className="mt-1.5 text-ink-soft">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <Browse catalog={catalog} />

      <JoinPanels />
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
    <section aria-labelledby="home-title" className="focus-on-dark bg-navy pb-12 pt-8 text-on-dark md:pb-20 md:pt-16">
      <Suspense fallback={null}>
        <HomeNotice />
      </Suspense>
      <div className={`${containerClass()} grid gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-center`}>
        <div className="min-w-0">
          <h1 id="home-title" className="heading-display max-w-[12em] text-on-dark">
            Find checked help for your home, with the price up front
          </h1>
          <p className="lead mt-5 max-w-[32em] text-on-dark-soft">
            Compare plumbers, electricians, cleaners, domestic workers, gardeners and more by price, photos of their work and
            reviews. A person at {site.name} checks every business before it can take a request.
          </p>
        </div>
        {featured && <FeaturedBusiness business={featured} />}
        {/* The search gets the whole width, so its three boxes have room. On
            phones it comes straight after the heading. */}
        <div className="min-w-0 max-lg:order-first max-lg:row-start-2 lg:col-span-2">
          <SearchPill size="lg" idPrefix="hero" className="shadow-hero" />
          <ul className="mt-5 flex flex-wrap gap-x-7 gap-y-2.5">
            {promises.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-2 text-on-dark">
                <Icon className="size-5 shrink-0 text-sun" strokeWidth={2.25} aria-hidden />
                {text}
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-white/15 pt-5">
            <EmergencyLink onDark className="-ml-3" />
            <ButtonLink href={signupPaths.business.href} variant="on-dark-outline" className="sm:ml-auto">
              Offer a home service? Join free
            </ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}

// One real business: a photo of its own work with a card over it showing
// what the comparison is about (price, rating, the checks), shown instead of
// claimed.
function FeaturedBusiness({ business }: { business: Business }) {
  const photo = business.cover ?? business.photos[0];
  const from = business.priceFrom;
  return (
    <Link
      href={proHref(business.slug)}
      className="group focus-on-light relative block rounded-panel focus-visible:outline-offset-4 focus-visible:[--focus-ring:var(--color-on-dark)] max-lg:order-last"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- photos come from /photos/<id>, already sized */}
      <img src={photo ?? ""} alt="" className="aspect-[16/10] w-full rounded-panel bg-navy-soft object-cover md:aspect-[2/1] lg:aspect-[5/4]" />
      <div className="relative mx-3 -mt-14 rounded-card bg-white p-4 text-ink shadow-hero sm:mx-5 md:absolute md:bottom-5 md:left-5 md:mx-0 md:mt-0 md:w-[22rem] md:max-w-[calc(100%-2.5rem)]">
        <div className="flex items-start gap-3">
          <Avatar name={business.name} color={business.color} logo={business.logo} size="size-11 text-base" />
          <p className="min-w-0 flex-1 leading-snug">
            <span className="block font-bold text-heading group-hover:underline">{business.name}</span>
            <span className="block text-body-sm text-ink-soft">{business.base}</span>
          </p>
          {from && (
            <p className="shrink-0 text-right leading-tight">
              <span className="block text-base text-ink-soft">{from.type === "hourly" ? "an hour" : "from"}</span>
              <span className="price block text-xl font-extrabold text-heading">{formatMoney(from.amount)}</span>
            </p>
          )}
        </div>
        {business.rating && (
          <p className="mt-2 flex items-center gap-1 text-body-sm text-ink-soft">
            <Star className="size-[1.125rem] fill-star text-star-edge" aria-hidden />
            <span className="font-bold text-ink tabular-nums">{business.rating.average.toFixed(1)}</span>(
            {business.rating.count} {business.rating.count === 1 ? "review" : "reviews"})
          </p>
        )}
        <div className="mt-3">
          <VerifiedBadges business={business} compact />
        </div>
      </div>
    </Link>
  );
}

// The most-asked services as tiles with their icon and the lowest price a
// business lists, then more as chips. Each opens the businesses for it.
function PopularServices({ catalog }: { catalog: Catalog }) {
  const popular = popularServices(catalog, 14);
  if (!popular.length) return null;
  const prices = new Map(typicalPrices(catalog, 99).map((r) => [r.service.slug, r.text]));
  const offered = new Set(catalog.listings.map((l) => l.service));
  const tiles = popular.slice(0, 8);
  const more = popular.slice(8);
  return (
    <section id="popular" aria-labelledby="popular-title" className={`${containerClass()} scroll-mt-28 ${sectionTop}`}>
      <SectionHead
        id="popular-title"
        title="Popular services"
        text="With the lowest price a business on LekkerFix lists for each. You agree the final price with the business you choose."
        link={{ href: "#services", label: `All ${catalog.services.length} services` }}
      />
      {/* Two across on phones (icon over the name), then rows of four. */}
      <ul className="mt-8 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {tiles.map((s) => (
          <li key={s.slug}>
            <Link
              href={prosHref({ service: s.slug })}
              className={`group flex h-full flex-col gap-3 p-4 sm:min-h-[5.5rem] sm:flex-row sm:items-center sm:gap-4 ${tappableCardClass}`}
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-input bg-brand-50 text-brand-700 transition-colors group-hover:bg-brand-100 sm:size-14 [&_svg]:size-7">
                <ServiceIcon icon={s.icon} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold leading-snug text-heading group-hover:underline">{s.name}</span>
                <span className="price block text-body-sm text-ink-soft">{prices.get(s.slug) ?? (offered.has(s.slug) ? "Price agreed with you" : "See who can help")}</span>
              </span>
              <ArrowRight className="size-5 shrink-0 text-brand-700 max-sm:hidden" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      {more.length > 0 && (
        <ul className="mt-5 flex flex-wrap gap-2.5">
          {more.map((s) => (
            <li key={s.slug}>
              <Link href={prosHref({ service: s.slug })} className={chipClass(false)}>
                <ServiceIcon icon={s.icon} className="text-brand-700" />
                {s.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Businesses with the most checks first, then the most reviews.
function CheckedBusinesses({ businesses }: { businesses: Business[] }) {
  if (!businesses.length) return null;
  const list = [...businesses]
    .sort((a, b) => businessChecks(b).length - businessChecks(a).length || (b.rating?.count ?? 0) - (a.rating?.count ?? 0))
    .slice(0, 4);
  return (
    <section aria-labelledby="checked-title" className={`${containerClass()} ${sectionTop}`}>
      <SectionHead
        id="checked-title"
        title={`Checked businesses on ${site.name}`}
        text="Photos of their own work, the checks we confirmed and what they charge."
        link={{ href: "/pros", label: "See all businesses" }}
      />
      {/* A row to swipe on phones, two then four across on wider screens. */}
      <ul className="-mx-4 mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-3 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4 [&::-webkit-scrollbar]:hidden">
        {list.map((b) => (
          <li key={b.slug} className="w-[82%] shrink-0 snap-start sm:w-auto">
            <ProCard business={b} />
          </li>
        ))}
      </ul>
    </section>
  );
}

// What a person at LekkerFix checks, what LekkerFix doesn't do, and what
// every profile shows.
function Trust() {
  return (
    <section id="trust" aria-labelledby="trust-title" className="mt-16 scroll-mt-28 bg-sand py-16 md:mt-24 md:py-24">
      <div className={`${containerClass()} grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16`}>
        <div>
          <h2 id="trust-title" className="heading-2 max-w-[13em]">
            A person checks every business before you see it
          </h2>
          <p className="lead mt-4 max-w-[30em] text-ink-soft">
            You&apos;re letting someone into your home. So the {site.name} team looks at every business by hand, and each profile
            shows exactly which checks we confirmed. Nothing more.
          </p>
        </div>
        <div className="grid gap-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-card bg-navy p-6 text-on-dark-soft shadow-card">
              <h3 className="heading-3 flex items-center gap-2.5 text-on-dark">
                <ShieldCheck className="size-6 shrink-0 text-sun" strokeWidth={2.25} aria-hidden />
                What we check
              </h3>
              <ul className="mt-4 grid gap-4">
                {weCheck.map(({ icon: Icon, title, text }) => (
                  <li key={title} className="flex gap-3">
                    <Icon className="mt-0.5 size-5 shrink-0 text-sun" strokeWidth={2.25} aria-hidden />
                    <p className="text-body-sm">
                      <span className="block font-bold text-on-dark">{title}</span>
                      {text}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-card border border-line bg-white p-6 shadow-card">
              <h3 className="heading-3 flex items-center gap-2.5">
                <BadgeX className="size-6 shrink-0 text-ink-soft" strokeWidth={2.25} aria-hidden />
                What we don&apos;t do
              </h3>
              <ul className="mt-4 grid gap-4">
                {weDont.map(({ title, text }) => (
                  <li key={title} className="text-body-sm text-ink-soft">
                    <span className="block font-bold text-ink">{title}</span>
                    {text}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="rounded-card border border-brand-100 bg-brand-50 p-5">
            <h3 className="font-bold text-heading">On every profile</h3>
            <ul className="mt-3 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
              {onEveryProfile.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-2.5 text-body-sm text-ink">
                  <Icon className="size-5 shrink-0 text-brand-700" strokeWidth={2.25} aria-hidden />
                  {text}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

// The two ways in: finding help, and listing a business.
function JoinPanels() {
  return (
    <section aria-label={`Get started with ${site.name}`} className={`${containerClass()} py-16 md:py-24`}>
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        <div className="focus-on-dark flex flex-col rounded-panel bg-navy p-6 text-on-dark-soft sm:p-10">
          <h2 className="heading-panel text-on-dark">Need help at home?</h2>
          <p className="mt-3 max-w-[30em] text-lg">
            Tell us what needs doing and see who can help, with their prices, before you ask. You don&apos;t need an account to send
            a request.
          </p>
          <div className="mt-auto flex flex-wrap gap-3 pt-7">
            <ButtonLink href="/pros" variant="sun" size="lg" icon={<ArrowRight aria-hidden />}>
              Find a business
            </ButtonLink>
            <HomeAccountAction />
          </div>
        </div>
        <div className="flex flex-col rounded-panel border border-brand-100 bg-brand-50 p-6 sm:p-10">
          <h2 className="heading-panel">Run a home-service business?</h2>
          <p className="mt-3 max-w-[30em] text-lg text-ink-soft">
            Plumbers, electricians, cleaners, domestic workers, gardeners and more: list your services and prices, show your work
            and get requests from people nearby. Free to join, and we check every business before it goes live.
          </p>
          <div className="mt-auto flex flex-wrap gap-3 pt-7">
            <ButtonLink href={signupPaths.business.href} size="lg">
              {signupPaths.business.title}
            </ButtonLink>
            <ButtonLink href="/for-pros" variant="tertiary" size="lg" icon={<ArrowRight aria-hidden />}>
              How it works for businesses
            </ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}

// A section's heading, its line, and a link on the right on wide screens.
function SectionHead({ id, title, text, link }: { id: string; title: string; text: string; link?: { href: string; label: string } }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
      <div className="min-w-0 max-w-[44rem]">
        <h2 id={id} className="heading-2">
          {title}
        </h2>
        <p className="mt-2 text-lg text-ink-soft">{text}</p>
      </div>
      {link && (
        <Link href={link.href} className="link inline-flex min-h-12 shrink-0 items-center gap-1.5 font-bold">
          {link.label}
          <ArrowRight className="size-5" aria-hidden />
        </Link>
      )}
    </div>
  );
}

// Every service by group, and the suburbs, like Fresha's "Browse by city".
function Browse({ catalog }: { catalog: Catalog }) {
  const areas = AREAS.map((name) => getPlace(name)).filter((p) => p !== undefined);
  return (
    <section id="services" aria-labelledby="browse-title" className={`${containerClass()} scroll-mt-28 ${sectionTop}`}>
      <h2 id="browse-title" className="heading-2">
        Browse every service
      </h2>
      <div className="mt-8 grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-3 lg:grid-cols-5">
        {groups.map((g) => {
          const list = servicesInGroup(catalog, g.slug);
          if (!list.length) return null;
          return (
            <div key={g.slug} className="min-w-0">
              <h3 className="border-b border-line pb-2 font-bold text-heading">{g.name}</h3>
              <ul className="mt-2">
                {list.map((s) => (
                  <li key={s.slug}>
                    <Link
                      href={prosHref({ service: s.slug })}
                      className="block py-1.5 text-body-sm leading-snug text-ink hover:text-brand-700 hover:underline"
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
          <h3 className="mt-12 text-lg font-bold text-heading">Popular areas</h3>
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
