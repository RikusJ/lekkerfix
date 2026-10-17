import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Camera,
  FileText,
  Handshake,
  IdCard,
  ListChecks,
  Lock,
  MessageSquare,
  Siren,
  UserCheck,
} from "lucide-react";
import { businessesFor, businessOf, getService, groups, servicesInGroup, type Business, type Catalog, type Service } from "@/lib/data";
import { site } from "@/lib/config";
import { listingPrice } from "@/lib/prices";
import { getCatalog } from "@/lib/server/catalog";
import { prosHref, requestHref } from "@/lib/urls";
import { ServiceIcon } from "@/components/service-icon";
import { ProCard } from "@/components/pro-card";
import { Avatar } from "@/components/avatar";
import { SetupNotice } from "@/components/setup-notice";
import { HeroSearch } from "./hero-search";
import { HomeNotice } from "./home-notice";

const popularSearches = ["domestic-workers", "plumbing", "electrical", "nannies-carers", "garden-services", "building-renovations"];

export default async function Home() {
  const catalog = await getCatalog();
  const { services, businesses } = catalog;
  // Listings people can book at a set price, one or two per business so a
  // single business doesn't fill the section.
  const perBusiness = new Map<string, number>();
  const bookable = catalog.listings
    .filter((l) => l.priceType !== "quote")
    .filter((l) => {
      const n = perBusiness.get(l.businessId) ?? 0;
      perBusiness.set(l.businessId, n + 1);
      return n < 2;
    })
    .slice(0, 8);

  return (
    <>
      <Hero catalog={catalog} />

      <section id="services" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16">
        <SectionHeading
          title="Everything for your home"
          subtitle={
            services.length
              ? `From a burst pipe to a weekly clean: ${services.length} kinds of service in ${site.city}.`
              : undefined
          }
        />
        {!catalog.configured && <SetupNotice className="mt-6" />}
        <DomesticWorkers catalog={catalog} />
        <div className="mt-12 space-y-12">
          {groups.map((g) => {
            const list = servicesInGroup(catalog, g.slug);
            if (!list.length) return null;
            return (
              <div key={g.slug}>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h3 className="text-lg font-semibold">{g.name}</h3>
                  <p className="text-sm text-ink-soft">{g.blurb}</p>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                  {list.map((s) => (
                    <ServiceTile key={s.slug} service={s} listed={businessesFor(catalog, s.slug).length} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="bg-canvas">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <SectionHeading title="How it works" subtitle="From a burst pipe to a spotless house, without phoning around." />
          <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Camera, title: "Tell us what you need", text: "Search for anything, from a leaking tap to a weekly maid. Add photos and your area. Two minutes, tops." },
              { icon: FileText, title: "Book or get quotes", text: "Book a pro's listed service at their price, or send your job to local pros and they quote." },
              { icon: ListChecks, title: "Pick your pro", text: "Compare prices, see which checks we've confirmed, and accept the quote you like." },
              { icon: Handshake, title: "Get it done", text: "Your pro gets your number and address, and you pay them directly once the work is done." },
            ].map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="relative rounded-2xl bg-white p-6">
                <span className="absolute right-5 top-5 text-4xl font-bold text-line">{i + 1}</span>
                <Icon className="size-6 text-brand-600" />
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-2 text-sm text-ink-soft">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {bookable.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionHeading title="Book at a set price" subtitle="No quote needed. Pick a time and the pro confirms." />
            <Link href="/request" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">
              Something else? Get a quote <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {bookable.map((listing) => {
              const service = getService(catalog, listing.service);
              const business = businessOf(catalog, listing);
              if (!service || !business) return null;
              return (
                <Link
                  key={listing.id}
                  href={requestHref({ service: service.slug, listing: listing.id, pro: business.slug })}
                  className="flex items-center gap-4 rounded-2xl border border-line p-4 transition hover:border-ink/25"
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-canvas">
                    <ServiceIcon icon={service.icon} className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{listing.name}</span>
                    <span className="block truncate text-sm text-ink-soft">
                      {business.name}
                      {listing.duration && ` · ${listing.duration}`}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block font-semibold">{listingPrice(listing)}</span>
                    <span className="text-xs text-brand-600">Book</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section id="trust" className="scroll-mt-20 bg-ink text-white">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 lg:grid-cols-2">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-brand-500">Trust comes first</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
              Only checked businesses get through your door.
            </h2>
            <p className="mt-4 text-white/70">
              You are letting someone into your home, sometimes every week. Every business on {site.name}, from
              electricians to domestic workers, is reviewed by our team before it can take a job.
            </p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {[
              { icon: IdCard, title: "Approved by a person", text: "Each business is looked at by the LekkerFix team before it appears on the site." },
              { icon: BadgeCheck, title: "Licences and insurance", text: "Trade registrations and liability cover are confirmed wherever the work needs them." },
              { icon: UserCheck, title: "Checks you can see", text: "Every profile shows exactly which checks we've confirmed, and nothing we haven't." },
              { icon: Lock, title: "Your details stay private", text: "Your number and address only go to the pro whose quote you accept." },
            ].map(({ icon: Icon, title, text }) => (
              <li key={title} className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
                <Icon className="size-6 text-brand-500" />
                <h3 className="mt-3 font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-white/65">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading title={`New on ${site.name}`} subtitle={`Local businesses that recently joined in ${site.city}.`} />
          {businesses.length > 0 && (
            <Link href="/pros" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">
              See all pros <ArrowRight className="size-4" />
            </Link>
          )}
        </div>
        {businesses.length > 0 ? (
          <div className="mt-8 grid gap-4">
            {businesses.slice(0, 3).map((b) => (
              <ProCard key={b.slug} business={b} />
            ))}
          </div>
        ) : (
          <div className="mt-8 rounded-2xl border border-dashed border-line p-8 text-center">
            <p className="font-semibold">The first businesses are joining now.</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-ink-soft">
              Post your job anyway: it goes to every pro who covers your area as they join.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link href="/request" className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white hover:bg-ink/85">
                Post a job
              </Link>
              <Link href="/signup" className="rounded-full px-5 py-2.5 text-sm font-semibold ring-1 ring-line hover:ring-ink/25">
                List your business
              </Link>
            </div>
          </div>
        )}
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-brand-500 p-8 text-white sm:p-12 lg:flex-row lg:items-center">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Do you offer a home service?</h2>
            <p className="mt-2 max-w-xl text-white/85">
              Tradespeople, cleaners, domestic workers, gardeners and more: list your services and prices, get requests
              from customers nearby and send quotes from your phone. Free to join.
            </p>
          </div>
          <Link href="/signup" className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 font-semibold text-brand-700 hover:bg-brand-50">
            List your business <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>
    </>
  );
}

function Hero({ catalog }: { catalog: Catalog }) {
  const listed = catalog.businesses.length;
  const popular = popularSearches.map((slug) => getService(catalog, slug)).filter((s) => s !== undefined);

  return (
    <section className="relative overflow-x-clip bg-gradient-to-b from-brand-50 to-white">
      <Suspense fallback={null}>
        <HomeNotice />
      </Suspense>
      {/* On large screens the search gets a full-width row under the
          headline and picture, so both fields have room to read. */}
      <div className="mx-auto grid max-w-6xl items-center gap-x-12 gap-y-10 px-4 py-14 sm:py-20 lg:grid-cols-[1.15fr_1fr]">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-medium text-ink-soft ring-1 ring-line">
            <span className="size-2 rounded-full bg-emerald-500" />
            {listed > 0 ? `${listed} checked ${listed === 1 ? "business" : "businesses"} in ${site.city}` : `Now open in ${site.city}`}
          </p>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight sm:text-6xl">
            Everything your home needs, <span className="text-brand-600">sorted.</span>
          </h1>
          <p className="mt-5 max-w-lg text-lg text-ink-soft">
            Find checked local pros, from plumbers and electricians to domestic workers, nannies, cleaners, gardeners,
            builders, pool and security pros. Book a service at its listed price, or get quotes for anything else.
          </p>
        </div>

        <div className="order-last lg:order-none">
          <HeroVisual />
        </div>

        <div className="min-w-0 lg:col-span-2">
          <HeroSearch />

          {popular.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-ink-soft">Popular:</span>
              {popular.map((s) => (
                <Link
                  key={s.slug}
                  href={prosHref({ service: s.slug })}
                  className="rounded-full bg-white px-3 py-1 font-medium ring-1 ring-line transition hover:ring-brand-500"
                >
                  {s.name}
                </Link>
              ))}
            </div>
          )}

          <Link
            href={requestHref({ urgency: "emergency" })}
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-red-600/20 hover:bg-red-700"
          >
            <Siren className="size-4" /> Emergency? Ask for someone now
          </Link>
        </div>
      </div>
    </section>
  );
}

// An illustration of a request on its way, not real data.
function HeroVisual() {
  return (
    <div className="relative mx-auto w-full max-w-sm" aria-hidden>
      <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-brand-200/40 blur-2xl" />
      <div className="rounded-3xl bg-white p-5 pb-12 shadow-2xl shadow-ink/10 ring-1 ring-line sm:pb-14">
        <div className="flex items-center justify-between text-xs text-ink-soft">
          <span>Your request · Rondebosch</span>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">Booked</span>
        </div>
        <h3 className="mt-3 text-lg font-semibold">Geyser leaking through ceiling</h3>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {["bg-sky-100", "bg-slate-200", "bg-amber-100"].map((c) => (
            <div key={c} className={`grid aspect-square place-items-center rounded-xl ${c}`}>
              <Camera className="size-5 text-ink/30" />
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-canvas p-3">
          <Avatar name="Your Plumber" color="bg-sky-600" size="size-10 text-sm" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Your plumber</p>
            <p className="text-xs text-ink-soft">Quote accepted · 3.2 km away</p>
          </div>
          <MessageSquare className="size-5 text-ink-soft" />
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-canvas">
          <div className="h-full w-2/3 rounded-full bg-brand-500" />
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-ink-soft">
          <span>Requested</span>
          <span>Quotes in</span>
          <span className="font-medium text-ink">Booked</span>
          <span>Done</span>
        </div>
      </div>
      <div className="absolute -bottom-6 -left-6 hidden rounded-2xl bg-white p-3 shadow-xl ring-1 ring-line sm:block">
        <p className="flex items-center gap-1 text-sm font-semibold">
          <BadgeCheck className="size-4 text-emerald-600" /> Licence checked
        </p>
        <p className="text-xs text-ink-soft">ID verified · Insured</p>
      </div>
    </div>
  );
}

// Domestic workers get their own spot near the top: it is one of the most
// asked-for services and easy to miss in the list.
function DomesticWorkers({ catalog }: { catalog: Catalog }) {
  const service = getService(catalog, "domestic-workers");
  if (!service) return null;
  const helpers = businessesFor(catalog, service.slug).slice(0, 3);

  return (
    <div className="mt-8 grid gap-6 rounded-3xl bg-brand-50 p-6 ring-1 ring-brand-100 sm:p-8 lg:grid-cols-[1.3fr_1fr] lg:items-center">
      <div>
        <p className="inline-flex items-center gap-2 text-sm font-semibold text-brand-700">
          <ServiceIcon icon={service.icon} className="size-4" /> Domestic workers and maids
        </p>
        <h3 className="mt-2 text-2xl font-semibold tracking-tight">A trusted helper for your home</h3>
        <p className="mt-2 max-w-lg text-ink-soft">
          Domestic workers for cleaning, laundry and ironing. Keep the same person every week, or book a once-off
          clean.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            href={prosHref({ service: service.slug })}
            className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white hover:bg-ink/85"
          >
            Find a domestic worker <ArrowRight className="size-4" />
          </Link>
          <Link
            href={requestHref({ service: service.slug })}
            className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold ring-1 ring-line hover:ring-ink/25"
          >
            Ask for a visit
          </Link>
        </div>
      </div>
      {helpers.length > 0 ? (
        <ul className="grid gap-2">
          {helpers.map((b) => (
            <li key={b.slug}>
              <HelperRow business={b} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-2xl bg-white p-5 ring-1 ring-line">
          <p className="font-semibold">Are you a domestic worker?</p>
          <p className="mt-1 text-sm text-ink-soft">
            List your services and rates on {site.name} and get asked for visits by families near you.
          </p>
          <Link href="/signup" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:underline">
            List your services <ArrowRight className="size-4" />
          </Link>
        </div>
      )}
    </div>
  );
}

function HelperRow({ business }: { business: Business }) {
  return (
    <Link
      href={`/pros/${business.slug}`}
      className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-line transition hover:ring-ink/25"
    >
      <Avatar name={business.name} color={business.color} size="size-10 text-sm" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{business.name}</span>
        <span className="block truncate text-xs text-ink-soft">
          {business.base}
          {business.yearsExperience ? ` · ${business.yearsExperience} years experience` : ""}
        </span>
      </span>
      <ArrowRight className="size-4 shrink-0 text-ink-soft" />
    </Link>
  );
}

function ServiceTile({ service, listed }: { service: Service; listed: number }) {
  return (
    <Link
      href={prosHref({ service: service.slug })}
      className="group flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-lg hover:shadow-brand-500/10"
    >
      <span className="grid size-11 place-items-center rounded-xl bg-brand-50 text-brand-600 transition group-hover:bg-brand-500 group-hover:text-white">
        <ServiceIcon icon={service.icon} className="size-5" />
      </span>
      <span className="font-semibold leading-snug">{service.name}</span>
      <span className="line-clamp-2 text-xs text-ink-soft">{service.blurb}</span>
      <span className="mt-auto text-xs font-medium">
        {listed ? `${listed} ${listed === 1 ? "pro" : "pros"} listed` : "Get quotes"}
      </span>
    </Link>
  );
}

function SectionHeading({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div>
      <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>
      {subtitle && <p className="mt-2 text-ink-soft">{subtitle}</p>}
    </div>
  );
}
