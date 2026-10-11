import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Camera,
  CreditCard,
  FileText,
  IdCard,
  MessageSquare,
  Siren,
  Star,
  Truck,
} from "lucide-react";
import { getService, groups, pros, prosForService, services, servicesInGroup, type Service } from "@/lib/data";
import { formatMoney, site } from "@/lib/config";
import { prosHref, requestHref } from "@/lib/urls";
import { ServiceIcon } from "@/components/service-icon";
import { ProCard } from "@/components/pro-card";
import { Avatar } from "@/components/avatar";
import { HeroSearch } from "./hero-search";

// Fixed-price jobs shown on the home page, across several kinds of work.
const featuredJobs: [service: string, job: string][] = [
  ["plumbing", "tap"],
  ["domestic-workers", "half-day"],
  ["electrical", "socket"],
  ["garden-services", "lawn"],
  ["pool-services", "weekly"],
  ["pest-control", "cockroach-ant"],
  ["plumbing", "drain"],
  ["domestic-workers", "laundry-ironing"],
];

const popularSearches = ["domestic-workers", "plumbing", "electrical", "nannies-carers", "garden-services", "building-renovations"];

function priceText(s: { priceFrom: number; priceUnit: string }) {
  return s.priceUnit === "quote"
    ? `Quotes from ${formatMoney(s.priceFrom)}`
    : `From ${formatMoney(s.priceFrom)} ${s.priceUnit}`;
}

export default function Home() {
  const topPros = [...pros].sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount).slice(0, 3);
  const jobs = featuredJobs.flatMap(([slug, id]) => {
    const service = getService(slug);
    const job = service?.fixedJobs.find((j) => j.id === id);
    return service && job ? [{ service, job }] : [];
  });

  return (
    <>
      <Hero />

      <section id="services" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16">
        <SectionHeading
          title="Everything for your home"
          subtitle={`From a burst pipe to a weekly clean: ${services.length} services, all bookable in ${site.city} today.`}
        />
        <DomesticWorkers />
        <div className="mt-12 space-y-12">
          {groups.map((g) => {
            const list = servicesInGroup(g.slug);
            if (!list.length) return null;
            return (
              <div key={g.slug}>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h3 className="text-lg font-semibold">{g.name}</h3>
                  <p className="text-sm text-ink-soft">{g.blurb}</p>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                  {list.map((s) => (
                    <ServiceTile key={s.slug} service={s} />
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
              { icon: Camera, title: "Tell us what you need", text: "Search for anything, from a leaking tap to a weekly maid. Add photos and your address. Two minutes, tops." },
              { icon: FileText, title: "Book or get quotes", text: "Common jobs have a fixed price you can book straight away. For anything else, local pros send quotes." },
              { icon: Truck, title: "Track your pro", text: "See who is coming, when they will arrive, and message them in the app." },
              { icon: CreditCard, title: "Pay when it's done", text: "Your payment is held safely and released once the job is finished. Then leave a review." },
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

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading title="Fixed-price jobs" subtitle="No quote needed. Book at a set price and pick a time." />
          <Link href="/request" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">
            Something else? Get a quote <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {jobs.map(({ service, job }) => (
            <Link
              key={`${service.slug}:${job.id}`}
              href={requestHref({ service: service.slug, job: job.id })}
              className="flex items-center gap-4 rounded-2xl border border-line p-4 transition hover:border-ink/25"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-canvas">
                <ServiceIcon icon={service.icon} className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{job.name}</span>
                <span className="block text-sm text-ink-soft">
                  {service.name} · {job.duration}
                </span>
              </span>
              <span className="text-right">
                <span className="block font-semibold">{formatMoney(job.price)}</span>
                <span className="text-xs text-brand-600">Book</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section id="trust" className="scroll-mt-20 bg-ink text-white">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 lg:grid-cols-2">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-brand-500">Trust comes first</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
              Only checked pros get through your door.
            </h2>
            <p className="mt-4 text-white/70">
              You are letting someone into your home, sometimes every week. Every pro on {site.name}, from electricians
              to domestic workers, is checked before they can take a job, and checked again every year.
            </p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {[
              { icon: IdCard, title: "ID and background checked", text: "Every pro passes an ID and criminal record check before their first job." },
              { icon: BadgeCheck, title: "Licensed and insured", text: "Trade registrations and public liability cover confirmed wherever the work needs them." },
              { icon: Star, title: "Real reviews only", text: "Only customers with a completed, paid job can leave a review." },
              { icon: CreditCard, title: "Payment protection", text: "Money is held until the job is done. Problems? We step in." },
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
          <SectionHeading title={`Top-rated pros in ${site.city}`} subtitle="Rated by neighbours who booked them." />
          <Link href="/pros" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">
            See all pros <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="mt-8 grid gap-4">
          {topPros.map((p) => (
            <ProCard key={p.slug} pro={p} />
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-brand-500 p-8 text-white sm:p-12 lg:flex-row lg:items-center">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Do you offer a home service?</h2>
            <p className="mt-2 max-w-xl text-white/85">
              Tradespeople, cleaners, domestic workers, gardeners and more: quotes, bookings, invoices and payments in
              one app. Free to start, and you only pay when we bring you a new customer.
            </p>
          </div>
          <Link href="/for-pros" className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 font-semibold text-brand-700 hover:bg-brand-50">
            Grow your business <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>
    </>
  );
}

function Hero() {
  const availableToday = pros.filter((p) => p.nextAvailable.startsWith("Today")).length;
  const popular = popularSearches.map((slug) => getService(slug)).filter((s) => s !== undefined);

  return (
    <section className="relative overflow-x-clip bg-gradient-to-b from-brand-50 to-white">
      {/* On large screens the search gets a full-width row under the
          headline and picture, so both fields have room to read. */}
      <div className="mx-auto grid max-w-6xl items-center gap-x-12 gap-y-10 px-4 py-14 sm:py-20 lg:grid-cols-[1.15fr_1fr]">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-medium text-ink-soft ring-1 ring-line">
            <span className="size-2 rounded-full bg-emerald-500" /> {availableToday} pros available today in {site.city}
          </p>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight sm:text-6xl">
            Everything your home needs, <span className="text-brand-600">sorted today.</span>
          </h1>
          <p className="mt-5 max-w-lg text-lg text-ink-soft">
            Book vetted pros near you, from plumbers and electricians to domestic workers, nannies, cleaners,
            gardeners, builders, pool and security pros. Fixed prices for common jobs, quotes for the rest, and
            emergency call-outs around the clock.
          </p>
        </div>

        <div className="order-last lg:order-none">
          <HeroVisual />
        </div>

        <div className="min-w-0 lg:col-span-2">
          <HeroSearch />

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

          <Link
            href={requestHref({ urgency: "emergency" })}
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-red-600/20 hover:bg-red-700"
          >
            <Siren className="size-4" /> Emergency? Get someone out now
          </Link>
        </div>
      </div>
    </section>
  );
}

function HeroVisual() {
  const pro = prosForService("plumbing")[0] ?? pros[0];
  return (
    <div className="relative mx-auto w-full max-w-sm" aria-hidden>
      <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-brand-200/40 blur-2xl" />
      <div className="rounded-3xl bg-white p-5 pb-12 shadow-2xl shadow-ink/10 ring-1 ring-line sm:pb-14">
        <div className="flex items-center justify-between text-xs text-ink-soft">
          <span>Job #4821 · Rondebosch</span>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">On the way</span>
        </div>
        <h3 className="mt-3 text-lg font-semibold">Geyser leaking through ceiling</h3>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {["bg-sky-100", "bg-slate-200", "bg-amber-100"].map((c, i) => (
            <div key={c} className={`grid aspect-square place-items-center rounded-xl ${c}`}>
              <Camera className="size-5 text-ink/30" />
              <span className="sr-only">Photo {i + 1}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-canvas p-3">
          <Avatar name={pro.name} color={pro.color} size="size-10 text-sm" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{pro.name}</p>
            <p className="text-xs text-ink-soft">Arriving 14:20 · 3.2 km away</p>
          </div>
          <MessageSquare className="size-5 text-ink-soft" />
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-canvas">
          <div className="h-full w-2/3 rounded-full bg-brand-500" />
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-ink-soft">
          <span>Requested</span>
          <span>Quote accepted</span>
          <span className="font-medium text-ink">On the way</span>
          <span>Done</span>
        </div>
      </div>
      <div className="absolute -bottom-6 -left-6 hidden rounded-2xl bg-white p-3 shadow-xl ring-1 ring-line sm:block">
        <p className="flex items-center gap-1 text-sm font-semibold">
          <Star className="size-4 fill-amber-400 text-amber-400" /> {pro.rating} from {pro.reviewCount} reviews
        </p>
        <p className="text-xs text-ink-soft">
          {pro.licence ?? "Background checked"}
          {pro.insuredFor && " · Insured"}
        </p>
      </div>
    </div>
  );
}

// Domestic workers get their own spot near the top: it is one of the most
// asked-for services and easy to miss in the list.
function DomesticWorkers() {
  const service = getService("domestic-workers");
  if (!service) return null;
  const job = service.fixedJobs[0];
  const helpers = [...prosForService(service.slug)]
    .sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount)
    .slice(0, 3);

  return (
    <div className="mt-8 grid gap-6 rounded-3xl bg-brand-50 p-6 ring-1 ring-brand-100 sm:p-8 lg:grid-cols-[1.3fr_1fr] lg:items-center">
      <div>
        <p className="inline-flex items-center gap-2 text-sm font-semibold text-brand-700">
          <ServiceIcon icon={service.icon} className="size-4" /> Domestic workers and maids
        </p>
        <h3 className="mt-2 text-2xl font-semibold tracking-tight">A trusted helper for your home</h3>
        <p className="mt-2 max-w-lg text-ink-soft">
          Background-checked domestic workers for cleaning, laundry and ironing. Keep the same person every week, or
          book a once-off clean. {priceText(service)}.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            href={prosHref({ service: service.slug })}
            className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white hover:bg-ink/85"
          >
            Find a domestic worker <ArrowRight className="size-4" />
          </Link>
          {job && (
            <Link
              href={requestHref({ service: service.slug, job: job.id })}
              className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold ring-1 ring-line hover:ring-ink/25"
            >
              {job.name}: {formatMoney(job.price)}
            </Link>
          )}
        </div>
      </div>
      {helpers.length > 0 && (
        <ul className="grid gap-2">
          {helpers.map((p) => (
            <li key={p.slug}>
              <Link
                href={`/pros/${p.slug}`}
                className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-line transition hover:ring-ink/25"
              >
                <Avatar name={p.name} color={p.color} size="size-10 text-sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{p.name}</span>
                  <span className="block truncate text-xs text-ink-soft">
                    {p.base} · {p.yearsExperience} years experience
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="flex items-center justify-end gap-1 text-sm font-semibold">
                    <Star className="size-3.5 fill-amber-400 text-amber-400" /> {p.rating}
                  </span>
                  <span className="block text-xs text-ink-soft">{p.reviewCount} reviews</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ServiceTile({ service }: { service: Service }) {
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
      <span className="mt-auto text-xs font-medium">{priceText(service)}</span>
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
