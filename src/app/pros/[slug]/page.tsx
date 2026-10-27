import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowRight, Briefcase, CalendarCheck, ChevronRight, Languages, MapPin, Route, Siren } from "lucide-react";
import { getBusiness, getService, listingsOf, type Business, type Service } from "@/lib/data";
import { formatDate } from "@/lib/jobs";
import type { Review } from "@/lib/types";
import { placesWithin } from "@/lib/places";
import { businessPrice, listingPrice } from "@/lib/prices";
import { getCatalog } from "@/lib/server/catalog";
import { publicReviews } from "@/lib/server/reviews";
import { prosHref, requestHref } from "@/lib/urls";
import { Avatar } from "@/components/avatar";
import { RatingLine, Stars } from "@/components/rating";
import { ServiceIcon } from "@/components/service-icon";
import { VerifiedBadges } from "@/components/verified-badges";
import { Badge, ButtonLink, Card, EmergencyLink, PageContainer, buttonClass } from "@/components/ui";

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
  const reviews = await publicReviews(business.id);

  const offered = business.services.map((slug) => getService(catalog, slug)).filter((s): s is Service => Boolean(s));
  const listings = listingsOf(catalog, business);
  const { lat, lng } = business;
  const nearby = lat !== null && lng !== null ? placesWithin({ lat, lng }, business.radiusKm).filter((p) => p.name !== business.base) : [];
  const areas = nearby.slice(0, MAX_AREAS);
  const more = nearby.slice(MAX_AREAS);
  const price = businessPrice(business);
  const firstName = business.contactName.split(" ")[0];
  const facts = [
    business.yearsExperience
      ? { icon: Briefcase, text: `${business.yearsExperience} ${business.yearsExperience === 1 ? "year" : "years"} experience` }
      : null,
    { icon: Route, text: `Travels up to ${business.radiusKm} km from ${business.base}` },
    business.languages.length ? { icon: Languages, text: `Speaks ${business.languages.join(", ")}` } : null,
    { icon: CalendarCheck, text: `On LekkerFix since ${formatDate(business.joined).split(" ").slice(1).join(" ")}` },
  ].filter((f) => f !== null);

  return (
    <PageContainer className="pb-16 pt-6 md:pb-24 md:pt-10">
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-x-1 text-body-sm font-semibold text-ink-soft">
          <li>
            <Link href="/pros" className="inline-flex min-h-11 items-center underline-offset-4 hover:text-ink hover:underline">
              Find a pro
            </Link>
          </li>
          <li aria-hidden>
            <ChevronRight className="size-4" />
          </li>
          <li className="min-w-0">
            <Link
              href={prosHref({ service: service.slug })}
              className="inline-flex min-h-11 items-center underline-offset-4 hover:text-ink hover:underline"
            >
              {service.name}
            </Link>
          </li>
        </ol>
      </nav>

      <Gallery business={business} />

      <div className="mt-4 grid gap-10 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-12">
        <div className="min-w-0 space-y-10">
          <header className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <Avatar
              name={business.name}
              color={business.color}
              logo={business.logo}
              size={`size-24 text-2xl ${business.cover || business.photos.length ? "-mt-14 ring-4 ring-canvas sm:-mt-16" : ""}`}
            />
            <div className="min-w-0 space-y-3">
              <div>
                <p className="text-body-sm font-bold text-brand-700">{service.pro}</p>
                <h1 className="heading-1 mt-1 [overflow-wrap:anywhere]">{business.name}</h1>
              </div>
              <p className="flex items-start gap-2 text-ink-soft">
                <MapPin className="mt-1 size-5 shrink-0" aria-hidden />
                <span>
                  {business.contactName} · Based in {business.base}
                </span>
              </p>
              <RatingLine rating={business.rating} />
              <VerifiedBadges business={business} />
              {business.emergency && (
                <Badge tone="alarm" icon={<Siren aria-hidden />}>
                  Emergency call-outs
                </Badge>
              )}
            </div>
          </header>

          <Card as="section" aria-label="About this business" padding="lg">
            <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {facts.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-start gap-2.5">
                  <Icon className="mt-1 size-5 shrink-0 text-ink-soft" aria-hidden />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
            {offered.length > 0 && (
              <div className="mt-5 border-t border-line pt-5">
                <h2 className="font-bold" id="offers-title">
                  Services
                </h2>
                <ul className="mt-2 flex flex-wrap gap-2" aria-labelledby="offers-title">
                  {offered.map((s) => (
                    <li key={s.slug} className="max-w-full">
                      <Badge tone={s.slug === service.slug ? "peach" : "sand"} icon={<ServiceIcon icon={s.icon} aria-hidden />}>
                        {s.name}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          {business.bio && (
            <section aria-labelledby="about-title">
              <h2 id="about-title" className="heading-3">
                About {business.name}
              </h2>
              <p className="mt-2 max-w-[34em] whitespace-pre-line">{business.bio}</p>
            </section>
          )}

          <section aria-labelledby="prices-title">
            <h2 id="prices-title" className="heading-3">
              Services and prices
            </h2>
            {listings.length ? (
              <>
                <p className="mt-1 text-ink-soft">Choose one of these, or ask them for anything else.</p>
                <ul className="mt-4 divide-y divide-line overflow-hidden rounded-card border border-line bg-white shadow-card">
                  {listings.map((l) => {
                    const listingService = getService(catalog, l.service);
                    const details = [offered.length > 1 ? listingService?.name : undefined, l.duration].filter(Boolean);
                    return (
                      <li key={l.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5">
                        <div className="min-w-0 flex-1">
                          <p className="text-lg font-bold leading-snug">{l.name}</p>
                          {details.length > 0 && <p className="text-body-sm text-ink-soft">{details.join(" · ")}</p>}
                          {l.description && <p className="mt-1 max-w-[34em] text-body-sm text-ink-soft">{l.description}</p>}
                        </div>
                        <div className="flex items-center justify-between gap-4 sm:justify-end">
                          <p className="price text-lg font-extrabold">{listingPrice(l)}</p>
                          <ButtonLink
                            href={requestHref({ service: l.service, listing: l.id, pro: business.slug })}
                            variant="secondary"
                            className="shrink-0"
                          >
                            Choose
                            <span className="sr-only">: {l.name}</span>
                          </ButtonLink>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              <Card tone="sand" className="mt-3">
                {business.name} hasn&apos;t listed prices yet. Send them your request and agree the price directly.
              </Card>
            )}
          </section>

          <Reviews business={business} reviews={reviews} />

          <section aria-labelledby="areas-title">
            <h2 id="areas-title" className="heading-3">
              Areas covered
            </h2>
            <p className="mt-1 text-ink-soft">
              Travels up to {business.radiusKm} km from {business.base}
              {areas.length > 0 ? ", including:" : "."}
            </p>
            <ul className="mt-3 flex flex-wrap gap-2">
              <li>
                <Badge tone="peach" icon={<MapPin aria-hidden />}>
                  {business.base}
                </Badge>
              </li>
              {areas.map((p) => (
                <li key={p.name}>
                  <Badge tone="sand">{p.name}</Badge>
                </li>
              ))}
            </ul>
            {more.length > 0 && (
              <details className="group mt-3">
                <summary className={buttonClass({ variant: "tertiary", className: "-ml-3 list-none [&::-webkit-details-marker]:hidden" })}>
                  <span className="group-open:hidden">Show {more.length} more areas</span>
                  <span className="hidden group-open:inline">Show fewer areas</span>
                </summary>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {more.map((p) => (
                    <li key={p.name}>
                      <Badge tone="sand">{p.name}</Badge>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>

          {/* Keeps the main action in reach while scrolling on a phone. */}
          <div className="sticky bottom-0 z-20 -mx-4 flex items-center justify-between gap-3 border-t border-line bg-white/95 px-4 py-3 shadow-panel sm:-mx-6 sm:px-6 lg:hidden">
            <div className="min-w-0">
              <p className="price text-xl font-extrabold leading-tight">{price.amount}</p>
              {price.note && <p className="text-badge text-ink-soft">{price.note}</p>}
            </div>
            <ButtonLink href={requestHref({ service: service.slug, pro: business.slug })} className="shrink-0" data-testid="profile-cta-bar">
              {ctaLabel(business)}
            </ButtonLink>
          </div>
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <BookingCard business={business} service={service} firstName={firstName} />
        </aside>
      </div>
    </PageContainer>
  );
}

function ctaLabel(business: Business) {
  return `Choose ${business.contactName.split(" ")[0]}`;
}

// The cover photo and photos of their work, as a grid: the cover large, the
// next four beside it, and the rest behind "See all".
function Gallery({ business }: { business: Business }) {
  const all = [business.cover, ...business.photos].filter((p): p is string => Boolean(p));
  if (!all.length) return null;
  const [first, ...rest] = all;
  const side = rest.slice(0, 4);
  const more = rest.slice(4);
  return (
    <section aria-label={`Photos from ${business.name}`} className="mt-4">
      {/* eslint-disable @next/next/no-img-element -- photos come from /photos/<id>, already sized */}
      <div className={`grid gap-2 overflow-hidden rounded-card ${side.length ? "sm:grid-cols-[3fr_2fr]" : ""}`}>
        <a href={first} target="_blank" rel="noreferrer" className="block">
          <img src={first} alt={`Photo 1 from ${business.name}`} className="aspect-[16/9] w-full object-cover sm:aspect-auto sm:h-full sm:max-h-[26rem]" />
        </a>
        {side.length > 0 && (
          <ul className={`grid gap-2 ${side.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
            {side.map((src, i) => (
              <li key={src}>
                <a href={src} target="_blank" rel="noreferrer" className="block h-full">
                  <img src={src} alt={`Photo ${i + 2} from ${business.name}`} className="aspect-[4/3] size-full object-cover" loading="lazy" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
      {more.length > 0 && (
        <details className="group mt-2">
          <summary className={buttonClass({ variant: "tertiary", className: "-ml-3 list-none [&::-webkit-details-marker]:hidden" })}>
            <span className="group-open:hidden">See all {all.length} photos</span>
            <span className="hidden group-open:inline">Show fewer photos</span>
          </summary>
          <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {more.map((src, i) => (
              <li key={src}>
                <a href={src} target="_blank" rel="noreferrer" className="block">
                  <img src={src} alt={`Photo ${i + 6} from ${business.name}`} className="aspect-square w-full rounded-input object-cover" loading="lazy" />
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
      {/* eslint-enable @next/next/no-img-element */}
    </section>
  );
}

function Reviews({ business, reviews }: { business: Business; reviews: Review[] }) {
  return (
    <section aria-labelledby="reviews-title">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="reviews-title" className="heading-3">
          Reviews
        </h2>
        <RatingLine rating={business.rating} />
      </div>
      {reviews.length ? (
        <ul className="mt-4 space-y-3">
          {reviews.map((r, i) => (
            <li key={i} className="rounded-card border border-line bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Stars value={r.rating} />
                <span className="text-body-sm text-ink-soft">
                  {r.author || "A customer"} · {formatDate(r.createdAt)}
                </span>
              </div>
              {r.body && <p className="mt-2 whitespace-pre-line [overflow-wrap:anywhere]">{r.body}</p>}
            </li>
          ))}
        </ul>
      ) : (
        <Card tone="sand" className="mt-3">
          No reviews yet. Customers can review {business.name} once a job is done.
        </Card>
      )}
    </section>
  );
}

function BookingCard({ business, service, firstName }: { business: Business; service: Service; firstName: string }) {
  const price = businessPrice(business);
  return (
    <Card panel padding="lg" className="shadow-panel!">
      <p className="price text-[2rem] font-extrabold leading-tight">{price.amount}</p>
      {price.note && <p className="text-ink-soft">{price.note}</p>}
      <ButtonLink
        href={requestHref({ service: service.slug, pro: business.slug })}
        size="lg"
        block
        icon={<ArrowRight aria-hidden />}
        className="mt-5"
        data-testid="profile-cta"
      >
        {ctaLabel(business)}
      </ButtonLink>
      {business.emergency && (
        <EmergencyLink href={requestHref({ service: service.slug, pro: business.slug, urgency: "emergency" })} className="-ml-3 mt-3">
          Need someone now?
        </EmergencyLink>
      )}
      <p className="mt-4 text-body-sm text-ink-soft">
        Asking is free. Only {firstName} gets your request. They accept it with a day and time, you can call, WhatsApp or
        message them, and you pay {firstName} directly.
      </p>
    </Card>
  );
}
