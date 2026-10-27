import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, BadgeCheck, CircleCheck, IdCard, Lock, ShieldCheck, UserCheck } from "lucide-react";
import { businessOf, getService, groups, servicesInGroup, type Catalog } from "@/lib/data";
import { site } from "@/lib/config";
import { listingPrice } from "@/lib/prices";
import { popularServices } from "@/lib/search";
import { getCatalog } from "@/lib/server/catalog";
import { prosHref, requestHref } from "@/lib/urls";
import { ProCard } from "@/components/pro-card";
import { ServiceIconDisc } from "@/components/service-icon";
import { SetupNotice } from "@/components/setup-notice";
import {
  Badge,
  ButtonLink,
  Card,
  CardLink,
  EmergencyLink,
  Section,
  SectionHeader,
  containerClass,
  signupPaths,
} from "@/components/ui";
import { AllServices } from "./all-services";
import { HeroSearch } from "./hero-search";
import { HomeNotice } from "./home-notice";
import { HomeSignup } from "./home-signup";

const steps = [
  {
    title: "Tell us what you need",
    text: "Search for anything, from a leaking tap to a weekly clean. Add your suburb, and photos if you like.",
  },
  {
    title: "Choose your business",
    text: "Compare checked local businesses by their prices, photos and reviews, and choose the one you like.",
  },
  {
    title: "Talk directly, and get it done",
    text: "They accept with a day and time. Call, WhatsApp or message them, and pay them directly once the work is done.",
  },
];

const checks = [
  { icon: IdCard, title: "Approved by a person", text: `Each business is looked at by the ${site.name} team before it appears.` },
  { icon: BadgeCheck, title: "Licences and insurance", text: "Trade registrations and liability cover are confirmed wherever the work needs them." },
  { icon: UserCheck, title: "Checks you can see", text: "Every profile shows which checks we've confirmed, and nothing we haven't." },
  { icon: Lock, title: "Your details stay private", text: "Your number and address only go to the business you choose." },
];

export default async function Home() {
  const catalog = await getCatalog();
  const { businesses } = catalog;
  // Listings people can book at a set price, two at most per business so a
  // single business doesn't fill the section.
  const perBusiness = new Map<string, number>();
  const bookable = catalog.listings
    .filter((l) => l.priceType !== "quote")
    .filter((l) => {
      const n = perBusiness.get(l.businessId) ?? 0;
      perBusiness.set(l.businessId, n + 1);
      return n < 2;
    })
    .slice(0, 6);

  return (
    <>
      <Hero />

      <Section id="how-it-works" tone="sand" labelledBy="how-title">
        <SectionHeader id="how-title" title="How it works" intro="From a burst pipe to a spotless house, without phoning around." />
        <ol className="grid gap-4 md:grid-cols-3">
          {steps.map((step, i) => (
            <Card as="li" key={step.title} padding="lg">
              <span
                className="grid size-12 place-items-center rounded-full bg-brand-600 text-xl font-extrabold text-white"
                aria-hidden
              >
                {i + 1}
              </span>
              <h3 className="heading-3 mt-4">{step.title}</h3>
              <p className="mt-2 text-ink-soft">{step.text}</p>
            </Card>
          ))}
        </ol>
        <ButtonLink href="/request" size="lg" icon={<ArrowRight aria-hidden />} className="mt-8">
          Ask for help
        </ButtonLink>
      </Section>

      <Services catalog={catalog} />

      {bookable.length > 0 && (
        <Section tone="white" labelledBy="set-price-title">
          <SectionHeader
            id="set-price-title"
            title="Book at a set price"
            intro="Pick a service at its listed price, and the business confirms a time."
            action={
              <ButtonLink href="/request" variant="tertiary">
                Something else? Ask for help
              </ButtonLink>
            }
          />
          {/* One column on a phone: the rows' truncated lines must not
              widen the grid past the screen. */}
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
            {bookable.map((listing) => {
              const service = getService(catalog, listing.service);
              const business = businessOf(catalog, listing);
              if (!service || !business) return null;
              return (
                <li key={listing.id} className="flex min-w-0">
                  <CardLink
                    href={requestHref({ service: service.slug, listing: listing.id, pro: business.slug })}
                    padding="sm"
                    className="w-full"
                  >
                    <span className="flex items-center gap-4">
                      <ServiceIconDisc icon={service.icon} className="size-12 rounded-2xl max-sm:hidden" />
                      <span className="flex min-w-0 flex-1 flex-wrap items-end justify-between gap-x-4 gap-y-1">
                        <span className="min-w-0 flex-1 basis-48">
                          <span className="block font-bold leading-snug">{listing.name}</span>
                          <span className="block text-body-sm text-ink-soft [overflow-wrap:anywhere]">
                            {business.name}
                            {listing.duration && ` · ${listing.duration}`}
                          </span>
                        </span>
                        <span className="sm:text-right">
                          <span className="price block text-lg font-extrabold">{listingPrice(listing)}</span>
                          <span className="block text-body-sm font-bold text-brand-700">Book</span>
                        </span>
                      </span>
                    </span>
                  </CardLink>
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      <Section id="trust" tone="sand" labelledBy="trust-title">
        <SectionHeader
          id="trust-title"
          title="Every business is checked before you see it."
          intro={`You're letting someone into your home. So a person at ${site.name} looks at every business before it can take a job.`}
        />
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {checks.map(({ icon: Icon, title, text }) => (
            <Card as="li" key={title}>
              <span className="grid size-12 place-items-center rounded-full bg-brand-100 text-brand-700" aria-hidden>
                <Icon className="size-6" />
              </span>
              <h3 className="heading-3 mt-4">{title}</h3>
              <p className="mt-2 text-ink-soft">{text}</p>
            </Card>
          ))}
        </ul>
      </Section>

      {/* Real businesses only: with none approved yet, the section is left out. */}
      {businesses.length > 0 && (
        <Section labelledBy="new-title">
          <SectionHeader
            id="new-title"
            title={`New on ${site.name}`}
            intro={`Local businesses that recently joined in ${site.city}.`}
            action={
              <ButtonLink href="/pros" variant="tertiary">
                See all businesses
              </ButtonLink>
            }
          />
          <div className="grid gap-4">
            {businesses.slice(0, 3).map((b) => (
              <ProCard key={b.slug} business={b} />
            ))}
          </div>
        </Section>
      )}

      <Section tone="ember" labelledBy="join-title">
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-16">
          <div className="min-w-0 max-w-[36em]">
            <h2 id="join-title" className="heading-2">
              Do you offer a home service?
            </h2>
            <p className="mt-3 text-lg md:text-xl">
              Plumbers, electricians, cleaners, domestic workers, gardeners and more: list your services, get requests
              from people nearby and talk to customers directly. Free to join.
            </p>
            <p className="mt-4 flex items-start gap-2.5 font-semibold">
              <CircleCheck className="mt-1 size-[1.375rem] shrink-0" aria-hidden />
              We check every business before it goes live.
            </p>
            {businesses.length === 0 && (
              <p className="mt-2 font-semibold">The first businesses are joining now. Be one of the first in {site.city}.</p>
            )}
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap lg:flex-col">
            <ButtonLink href={signupPaths.business.href} variant="on-dark" size="lg" data-testid="home-signup-business">
              {signupPaths.business.title}
            </ButtonLink>
            <ButtonLink href="/for-pros" variant="on-dark-outline" size="lg">
              How it works for businesses
            </ButtonLink>
          </div>
        </div>
      </Section>
    </>
  );
}

function Hero() {
  return (
    <section
      aria-labelledby="home-title"
      className="bg-[radial-gradient(760px_520px_at_88%_18%,var(--color-brand-100),transparent_70%),radial-gradient(520px_360px_at_6%_100%,var(--color-sand),transparent_70%)] pb-16 pt-8 md:pb-20 md:pt-14"
    >
      <Suspense fallback={null}>
        <HomeNotice />
      </Suspense>
      {/* On a phone the sign-up choice comes after the search, so asking
          for help stays the first thing. */}
      <div className={`${containerClass()} grid items-start gap-x-10 gap-y-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]`}>
        <div className="min-w-0">
          <Badge tone="leaf" icon={<ShieldCheck aria-hidden />}>
            Every business is checked by our team
          </Badge>
          <h1 id="home-title" className="heading-display mt-5 max-w-[13.5em]">
            Help for your home, from people <span className="text-brand-600">we&apos;ve checked.</span>
          </h1>
          <p className="lead mt-4 max-w-[34em] text-ink-soft">
            Plumbers, electricians, domestic workers, gardeners and more in {site.city}. Tell us what you need and choose
            who does it. Asking is free.
          </p>
          <HeroSearch className="mt-7" />
          <div className="mt-5 flex flex-col items-start gap-1">
            <EmergencyLink className="-ml-3" />
            <p className="flex flex-wrap items-center gap-x-1.5 text-ink-soft">
              Rather choose a business yourself?
              <Link href="/pros" className="link inline-flex min-h-11 items-center">
                Find a pro
              </Link>
            </p>
          </div>
        </div>
        <HomeSignup className="lg:mt-2" />
      </div>
    </section>
  );
}

// The most-asked services as tiles, and the rest a tap away.
function Services({ catalog }: { catalog: Catalog }) {
  const popular = popularServices(catalog, 8);
  return (
    <Section id="services" labelledBy="services-title">
      <SectionHeader
        id="services-title"
        title="What can we help with?"
        intro="Our most-asked services. Choose one to compare businesses."
      />
      {!catalog.configured && <SetupNotice className="mb-6" />}
      {popular.length > 0 && (
        <>
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {popular.map((s) => (
              <li key={s.slug} className="flex min-w-0">
                <CardLink href={prosHref({ service: s.slug })} cue="See prices" padding="sm" className="w-full">
                  <ServiceIconDisc icon={s.icon} className="size-11 rounded-[14px] sm:size-12 sm:rounded-2xl" />
                  <span className="heading-tile mt-2 block [overflow-wrap:anywhere]">{s.name}</span>
                  <span className="block text-body-sm text-ink-soft max-sm:hidden">{s.blurb}</span>
                </CardLink>
              </li>
            ))}
          </ul>
          <AllServices count={catalog.services.length}>
            {groups.map((g) => {
              const list = servicesInGroup(catalog, g.slug);
              if (!list.length) return null;
              return (
                <section key={g.slug} aria-labelledby={`group-${g.slug}`} className="mt-8">
                  <h3 id={`group-${g.slug}`} className="heading-3">
                    {g.name}
                  </h3>
                  <p className="text-ink-soft">{g.blurb}</p>
                  <ul className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
                    {list.map((s) => (
                      <li key={s.slug} className="flex min-w-0">
                        <CardLink href={prosHref({ service: s.slug })} padding="sm" className="min-h-16 w-full gap-2!">
                          <span className="block font-bold leading-snug [overflow-wrap:anywhere]">{s.name}</span>
                        </CardLink>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </AllServices>
        </>
      )}
    </Section>
  );
}
