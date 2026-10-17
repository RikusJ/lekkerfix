import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Briefcase, CalendarCheck, ChevronRight, Languages, MapPin, Route, Siren } from "lucide-react";
import { getBusiness, getService, listingsOf, type Business, type Service } from "@/lib/data";
import { formatDate } from "@/lib/jobs";
import { placesWithin } from "@/lib/places";
import { businessPrice, listingPrice } from "@/lib/prices";
import { getCatalog } from "@/lib/server/catalog";
import { prosHref, requestHref } from "@/lib/urls";
import { Avatar } from "@/components/avatar";
import { ServiceIcon } from "@/components/service-icon";
import { VerifiedBadges } from "@/components/verified-badges";

const MAX_AREAS = 12;
// generateStaticParams must name at least one page, even before any
// business is approved. This one is never a real business.
const PLACEHOLDER = "__none__";

// Every approved business is known when the site is built, and the rest
// render on first visit. Either way the page is static: an unknown slug
// waits for the full render, so notFound() sends a real 404.
export const ensureStatic = "navigation";

export async function generateStaticParams() {
  const { businesses } = await getCatalog();
  return businesses.length ? businesses.map((b) => ({ slug: b.slug })) : [{ slug: PLACEHOLDER }];
}

// "Plumber" -> "plumber", but "TV installer" stays as it is.
function lowerFirst(text: string) {
  return /^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text;
}

async function load(slug: string) {
  const catalog = await getCatalog();
  const business = getBusiness(catalog, slug);
  const service = business && (getService(catalog, business.service) ?? getService(catalog, business.services[0]));
  return { catalog, business, service };
}

export async function generateMetadata(props: PageProps<"/pros/[slug]">): Promise<Metadata> {
  const { business, service } = await load((await props.params).slug);
  if (!business) return { title: "Pro not found" };
  return { title: service ? `${business.name}, ${lowerFirst(service.pro)} in ${business.base}` : business.name };
}

export default async function ProPage(props: PageProps<"/pros/[slug]">) {
  const { catalog, business, service } = await load((await props.params).slug);
  if (!business || !service) notFound();

  const offered = business.services.map((slug) => getService(catalog, slug)).filter((s): s is Service => Boolean(s));
  const listings = listingsOf(catalog, business);
  const { lat, lng } = business;
  const nearby = lat !== null && lng !== null ? placesWithin({ lat, lng }, business.radiusKm).filter((p) => p.name !== business.base) : [];
  const areas = nearby.slice(0, MAX_AREAS);
  const price = businessPrice(business);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm font-medium text-ink-soft">
        <Link href="/pros" className="hover:text-ink">
          All pros
        </Link>
        <ChevronRight className="size-4 shrink-0" />
        <Link href={prosHref({ service: service.slug })} className="truncate hover:text-ink">
          {service.name}
        </Link>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-10">
          <header className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <Avatar name={business.name} color={business.color} size="size-20 text-2xl" />
            <div className="min-w-0 space-y-2">
              <p className="text-sm font-medium text-brand-600">{service.pro}</p>
              <h1 className="text-3xl font-semibold tracking-tight [overflow-wrap:anywhere]">{business.name}</h1>
              <p className="text-ink-soft">
                {business.contactName} · based in {business.base}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-canvas px-2.5 py-0.5 text-xs font-medium">New on LekkerFix</span>
                {business.emergency && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">
                    <Siren className="size-3.5" />
                    Emergency call-outs
                  </span>
                )}
              </div>
            </div>
          </header>

          <div className="space-y-4">
            <ul className="flex flex-wrap gap-2" aria-label="Services">
              {offered.map((s, i) => (
                <li
                  key={s.slug}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium ${
                    i === 0 ? "bg-brand-50 text-brand-700 ring-1 ring-brand-200" : "bg-canvas text-ink"
                  }`}
                >
                  <ServiceIcon icon={s.icon} className="size-4" />
                  {s.name}
                </li>
              ))}
            </ul>
            {business.languages.length > 0 && (
              <p className="flex items-center gap-2 text-sm text-ink-soft">
                <Languages className="size-4 shrink-0" />
                Speaks {business.languages.join(", ")}
              </p>
            )}
            <VerifiedBadges business={business} />
          </div>

          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Stat icon={CalendarCheck} label="On LekkerFix since" value={formatDate(business.joined).split(" ").slice(1).join(" ")} />
            {business.yearsExperience ? (
              <Stat
                icon={Briefcase}
                label="Experience"
                value={`${business.yearsExperience} ${business.yearsExperience === 1 ? "year" : "years"}`}
              />
            ) : null}
            <Stat icon={Route} label="Travel radius" value={`${business.radiusKm} km`} />
          </dl>

          {business.bio && (
            <section>
              <h2 className="text-xl font-semibold">About</h2>
              <p className="mt-2 whitespace-pre-line text-ink-soft">{business.bio}</p>
            </section>
          )}

          <section>
            <h2 className="text-xl font-semibold">Services and prices</h2>
            {listings.length ? (
              <>
                <p className="mt-1 text-sm text-ink-soft">Book one of these, or ask for a quote for anything else.</p>
                <ul className="mt-4 divide-y divide-line rounded-2xl border border-line">
                  {listings.map((l) => {
                    const listingService = getService(catalog, l.service);
                    const details = [offered.length > 1 ? listingService?.name : undefined, l.duration].filter(Boolean);
                    return (
                      <li key={l.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium">{l.name}</p>
                          {details.length > 0 && <p className="text-sm text-ink-soft">{details.join(" · ")}</p>}
                          {l.description && <p className="mt-1 text-sm text-ink-soft">{l.description}</p>}
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <p className="font-semibold">{listingPrice(l)}</p>
                          <Link
                            href={requestHref({ service: l.service, listing: l.id, pro: business.slug })}
                            className="shrink-0 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-ink/85"
                          >
                            {l.priceType === "quote" ? "Ask for a quote" : "Book"}
                          </Link>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              <p className="mt-3 rounded-2xl bg-canvas p-5 text-sm text-ink-soft">
                {business.name} hasn&apos;t listed prices yet. Ask for a quote and they&apos;ll send you one.
              </p>
            )}
          </section>

          <section>
            <h2 className="text-xl font-semibold">Areas covered</h2>
            <p className="mt-1 text-sm text-ink-soft">
              Travels up to {business.radiusKm} km from {business.base}
              {areas.length > 0 ? ", including:" : "."}
            </p>
            <ul className="mt-3 flex flex-wrap gap-2">
              <li className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1.5 text-sm font-medium text-brand-700">
                <MapPin className="size-3.5" />
                {business.base}
              </li>
              {areas.map((p) => (
                <li key={p.name} className="rounded-full bg-canvas px-3 py-1.5 text-sm">
                  {p.name}
                </li>
              ))}
              {nearby.length > areas.length && (
                <li className="px-1 py-1.5 text-sm text-ink-soft">and {nearby.length - areas.length} more</li>
              )}
            </ul>
          </section>

          {/* Keeps the main action in reach while scrolling on a phone. */}
          <div className="sticky bottom-0 z-20 -mx-4 flex items-center justify-between gap-3 border-t border-line bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
            <div className="min-w-0">
              <p className="text-lg font-semibold leading-tight">{price.amount}</p>
              {price.note && <p className="truncate text-xs text-ink-soft">{price.note}</p>}
            </div>
            <Link
              href={requestHref({ service: service.slug, pro: business.slug })}
              className="shrink-0 rounded-full bg-brand-500 px-5 py-3 text-sm font-semibold text-white hover:bg-brand-600"
            >
              {ctaLabel(business, service)}
            </Link>
          </div>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <BookingCard business={business} service={service} />
        </aside>
      </div>
    </div>
  );
}

function ctaLabel(business: Business, service: Service) {
  return service.booking === "visit" ? `Book ${business.contactName.split(" ")[0]}` : "Request a quote";
}

function BookingCard({ business, service }: { business: Business; service: Service }) {
  const price = businessPrice(business);
  return (
    <div className="rounded-3xl bg-white p-6 shadow-xl shadow-ink/5 ring-1 ring-line">
      <p className="text-3xl font-semibold">{price.amount}</p>
      {price.note && <p className="text-sm text-ink-soft">{price.note}</p>}
      <Link
        href={requestHref({ service: service.slug, pro: business.slug })}
        className="mt-5 block rounded-full bg-brand-500 px-6 py-3 text-center font-semibold text-white hover:bg-brand-600"
      >
        {ctaLabel(business, service)}
      </Link>
      {business.emergency && (
        <Link
          href={requestHref({ service: service.slug, pro: business.slug, urgency: "emergency" })}
          className="mt-2 flex items-center justify-center gap-2 rounded-full px-6 py-3 font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-50"
        >
          <Siren className="size-4" /> Emergency call-out
        </Link>
      )}
      <p className="mt-4 text-center text-xs text-ink-soft">
        Asking is free. You agree on the price before any work starts, and pay {business.contactName.split(" ")[0]}{" "}
        directly.
      </p>
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="flex flex-col rounded-2xl bg-canvas p-4">
      <Icon className="size-5 text-ink-soft" />
      <dt className="order-last text-xs text-ink-soft">{label}</dt>
      <dd className="mt-2 text-lg font-semibold">{value}</dd>
    </div>
  );
}
