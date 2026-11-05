import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowRight, Briefcase, CalendarCheck, ChevronRight, Languages, MapPin, Navigation, Route, Siren, Store } from "lucide-react";
import { getBusiness, getService, listingsOf, type Business, type Service } from "@/lib/data";
import { formatDate } from "@/lib/jobs";
import { formatMoney, site } from "@/lib/config";
import type { Review } from "@/lib/types";
import { placesWithin } from "@/lib/places";
import { listingPrice } from "@/lib/prices";
import { getCatalog } from "@/lib/server/catalog";
import { publicReviews } from "@/lib/server/reviews";
import { directionsHref, fullAddress, prosHref, requestHref } from "@/lib/urls";
import { Avatar } from "@/components/avatar";
import { RatingLine, Stars } from "@/components/rating";
import { ServiceIcon } from "@/components/service-icon";
import { CheckLedger } from "@/components/verified-badges";
import { Badge, Card, EmergencyLink, PageContainer, buttonClass } from "@/components/ui";
import { BookLink } from "./book-link";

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

// The page frame is shared by every business, so it shows the moment a link
// is pressed; the business itself (it depends on the address) fills in
// behind the Suspense.
export default function ProPage(props: PageProps<"/pros/[slug]">) {
  return (
    <PageContainer className="pb-16 pt-6 md:pb-24 md:pt-10">
      <Suspense fallback={<ProSkeleton />}>
        <Pro params={props.params} />
      </Suspense>
    </PageContainer>
  );
}

function ProSkeleton() {
  return (
    <div className="space-y-6 pt-2" aria-hidden>
      <div className="h-5 w-48 animate-pulse rounded-badge bg-sand" />
      <div className="flex items-center gap-4">
        <div className="size-16 shrink-0 animate-pulse rounded-card bg-sand max-sm:hidden" />
        <div className="h-10 w-2/3 animate-pulse rounded-badge bg-sand" />
      </div>
      <div className="aspect-[16/7] animate-pulse rounded-card bg-sand" />
      <div className="h-56 animate-pulse rounded-card bg-sand" />
    </div>
  );
}

async function Pro({ params }: Pick<PageProps<"/pros/[slug]">, "params">) {
  const { catalog, business, service } = await load((await params).slug);
  if (!business || !service) notFound();
  const reviews = await publicReviews(business.id);

  const offered = business.services.map((slug) => getService(catalog, slug)).filter((s): s is Service => Boolean(s));
  const listings = listingsOf(catalog, business);
  const { lat, lng } = business;
  const nearby = lat !== null && lng !== null ? placesWithin({ lat, lng }, business.radiusKm).filter((p) => p.name !== business.base) : [];
  const areas = nearby.slice(0, MAX_AREAS);
  const more = nearby.slice(MAX_AREAS);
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
    <>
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

      <header className="mt-2 flex items-start gap-4">
        <Avatar name={business.name} color={business.color} logo={business.logo} size="size-16 text-xl max-sm:hidden" />
        <div className="min-w-0 space-y-2">
          <h1 className="heading-1 text-heading [overflow-wrap:anywhere]">{business.name}</h1>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-ink-soft">
            {business.rating ? (
              <span className="inline-flex items-center gap-1.5">
                <span className="font-bold text-ink">{business.rating.average.toFixed(1)}</span>
                <Stars value={Math.round(business.rating.average)} />
                <a href="#pro-reviews" className="link">
                  ({business.rating.count})
                </a>
              </span>
            ) : (
              <span>New on {site.name}</span>
            )}
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-[1.125rem]" aria-hidden />
              {business.base}
            </span>
            <span aria-hidden>·</span>
            <span>{offered.map((s) => s.pro).join(", ")}</span>
          </p>
          {business.emergency && (
            <Badge tone="alarm" icon={<Siren aria-hidden />}>
              Emergency call-outs
            </Badge>
          )}
        </div>
      </header>

      <Gallery business={business} />

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-12">
        <div className="min-w-0 space-y-12">
          {/* Fresha's tabs: they stay under the header on wide screens. */}
          <section aria-labelledby="checks-title">
            <h2 id="checks-title" className="heading-3">
              What {site.name} checked
            </h2>
            <CheckLedger business={business} className="mt-3" />
            {!business.checks.id && !business.checks.licence && !business.checks.insurance && !business.checks.background && (
              <p className="mt-2 text-ink-soft">
                The {site.name} team approved {business.name} before it could take requests. No licence, insurance or background
                check is confirmed yet.
              </p>
            )}
          </section>

          <nav aria-label="On this page" className="z-10 border-b border-line bg-canvas lg:sticky lg:top-20">
            <ul className="flex gap-6 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {[
                ["#pro-services", "Services"],
                ["#pro-reviews", "Reviews"],
                ["#pro-about", "About"],
                ["#pro-areas", "Areas"],
              ].map(([href, label], i) => (
                <li key={href} className="shrink-0">
                  <a
                    href={href}
                    className={`inline-flex min-h-13 items-center text-lg ${
                      i === 0 ? "font-bold text-heading shadow-[inset_0_-3px_0_var(--color-brand-600)]" : "text-ink-soft hover:text-heading"
                    }`}
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <section id="pro-services" aria-labelledby="prices-title" className="scroll-mt-28">
            <h2 id="prices-title" className="heading-3">
              Services
            </h2>
            <p className="mt-1 max-w-[36em] text-ink-soft">
              Choose a service and send a request. {firstName} accepts with an estimated day, then agrees the exact time with you.
            </p>
            {offered.map((s) => {
              const own = listings.filter((l) => l.service === s.slug);
              return (
                <div key={s.slug} className="mt-5">
                  {offered.length > 1 && (
                    <h3 className="mb-2 flex items-center gap-2 text-lg font-bold">
                      <ServiceIcon icon={s.icon} className="size-5 text-brand-700" aria-hidden />
                      {s.name}
                    </h3>
                  )}
                  <ul className="rounded-card border border-line bg-white px-4 shadow-card sm:px-5 [&>li:last-child]:border-b-0">
                    {own.map((l) => (
                      <PriceRow
                        key={l.id}
                        name={l.name}
                        price={listingPrice(l)}
                        detail={l.description}
                        time={l.duration}
                        action={
                          <BookLink booking={{ service: l.service, listing: l.id, pro: business.slug }} variant="secondary">
                            Request<span className="sr-only">: {l.name}</span>
                          </BookLink>
                        }
                      />
                    ))}
                    <PriceRow
                      name={own.length ? "Something else" : `${s.name}: tell them what you need`}
                      price="Price agreed with you"
                      detail={`Describe the job, and agree the price with ${firstName}.`}
                      action={
                        <BookLink booking={{ service: s.slug, pro: business.slug }} variant="secondary">
                          Describe it<span className="sr-only">: something else in {s.name}</span>
                        </BookLink>
                      }
                    />
                  </ul>
                </div>
              );
            })}
          </section>

          <Reviews business={business} reviews={reviews} />

          <section id="pro-about" aria-labelledby="about-title" className="scroll-mt-28 space-y-4">
            <h2 id="about-title" className="heading-3">
              About {business.name}
            </h2>
            {business.bio && <p className="max-w-[34em] whitespace-pre-line">{business.bio}</p>}
            <Card padding="lg">
              <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                {facts.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-start gap-2.5">
                    <Icon className="mt-1 size-5 shrink-0 text-ink-soft" aria-hidden />
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </section>

          {business.address && (
            <section id="pro-address" aria-labelledby="address-title" className="scroll-mt-28">
              <h2 id="address-title" className="heading-3">
                Address
              </h2>
              <Card padding="lg" className="mt-3 flex flex-wrap items-center gap-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-card bg-brand-50 text-brand-700">
                  <Store className="size-6" aria-hidden />
                </span>
                <div className="min-w-[12rem] flex-1">
                  <p className="text-lg font-bold leading-snug [overflow-wrap:anywhere]" data-testid="profile-address">
                    {fullAddress(business)}
                  </p>
                  <p className="text-body-sm text-ink-soft">You can visit {business.name} here.</p>
                </div>
                <a
                  href={directionsHref(business)}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonClass({ variant: "secondary", className: "shrink-0 max-sm:w-full" })}
                >
                  <Navigation aria-hidden />
                  Get directions
                  <span className="sr-only"> (opens Google Maps)</span>
                </a>
              </Card>
            </section>
          )}

          <section id="pro-areas" aria-labelledby="areas-title" className="scroll-mt-28">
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
          <div className="focus-on-dark sticky bottom-0 z-20 -mx-4 flex items-center justify-between gap-3 bg-navy px-4 py-3 text-on-dark sm:-mx-6 sm:px-6 lg:hidden">
            <div className="min-w-0">
              <p className="price font-bold leading-tight">{fromText(business)}</p>
              <p className="text-badge text-on-dark-soft">
                {listings.length} {listings.length === 1 ? "service" : "services"} listed
              </p>
            </div>
            <BookLink booking={{ service: service.slug, pro: business.slug }} variant="sun" className="shrink-0" data-testid="profile-cta-bar">
              Request
            </BookLink>
          </div>
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <BookingCard business={business} service={service} firstName={firstName} />
        </aside>
      </div>
    </>
  );
}

// The cover photo and photos of their work, as a grid: the cover large, the
// next four beside it, and the rest behind "See all".
function Gallery({ business }: { business: Business }) {
  const all = [business.cover, ...business.photos].filter((p): p is string => Boolean(p));
  if (!all.length) return null;
  const [first, ...rest] = all;
  // Like Fresha: the cover large and two more stacked beside it.
  const side = rest.slice(0, 2);
  const more = rest.slice(2);
  return (
    <section aria-label={`Photos from ${business.name}`} className="mt-6">
      {/* eslint-disable @next/next/no-img-element -- photos come from /photos/<id>, already sized */}
      <div className={`grid gap-1.5 overflow-hidden rounded-panel sm:h-[22rem] lg:h-[28rem] ${side.length ? "sm:grid-cols-[3fr_2fr]" : ""}`}>
        <a href={first} target="_blank" rel="noreferrer" className="block min-h-0">
          <img src={first} alt={`Photo 1 from ${business.name}`} className="aspect-[16/9] w-full object-cover sm:aspect-auto sm:h-full" />
        </a>
        {side.length > 0 && (
          <ul className={`grid min-h-0 gap-1.5 max-sm:grid-cols-2 ${side.length > 1 ? "sm:grid-rows-2" : ""}`}>
            {side.map((src, i) => (
              <li key={src} className="min-h-0">
                <a href={src} target="_blank" rel="noreferrer" className="block h-full">
                  <img src={src} alt={`Photo ${i + 2} from ${business.name}`} className="aspect-[4/3] size-full object-cover sm:aspect-auto" loading="lazy" />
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
                  <img src={src} alt={`Photo ${i + 4} from ${business.name}`} className="aspect-square w-full rounded-badge object-cover" loading="lazy" />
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
    <section id="pro-reviews" aria-labelledby="reviews-title" className="scroll-mt-28">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="reviews-title" className="heading-3">
          Reviews
        </h2>
        <RatingLine rating={business.rating} />
      </div>
      {reviews.length ? (
        <ul className="mt-4 space-y-3">
          {reviews.map((r, i) => (
            <li key={i} className="rounded-card border border-line bg-white p-4 shadow-card sm:p-5">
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

// "From R 380", "R 280 an hour" or "Price agreed with you".
function fromText(business: Business) {
  const from = business.priceFrom;
  if (!from) return "Price agreed with you";
  return from.type === "hourly" ? `${formatMoney(from.amount)} an hour` : `From ${formatMoney(from.amount)}`;
}

// A line of the price list: the name and the price on one line, the
// details under them and the Request button at the end.
function PriceRow({
  name,
  price,
  detail,
  time,
  action,
}: {
  name: string;
  price: string;
  detail?: string;
  time?: string;
  action: ReactNode;
}) {
  return (
    // Phones: the name and details over the price and the button. Wider:
    // the price and button in a column on the right.
    <li
      className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-2 border-b border-line py-4 [grid-template-areas:'name_name'_'detail_detail'_'price_action'] sm:[grid-template-areas:'name_price'_'detail_action']"
      data-testid="profile-service"
    >
      <p className="min-w-0 text-lg font-bold leading-snug text-heading [grid-area:name] [overflow-wrap:anywhere]">{name}</p>
      <p className="price text-lg font-extrabold leading-snug text-heading [grid-area:price] max-sm:self-center sm:text-right">{price}</p>
      <div className="max-w-[34em] text-body-sm text-ink-soft [grid-area:detail]">
        {detail && <p>{detail}</p>}
        {time && <p>Time: {time}</p>}
      </div>
      <div className="self-end justify-self-end [grid-area:action]">{action}</div>
    </li>
  );
}

function BookingCard({ business, service, firstName }: { business: Business; service: Service; firstName: string }) {
  const from = business.priceFrom;
  return (
    <section aria-labelledby="request-card-title" className="rounded-panel border border-line border-t-4 border-t-brand-600 bg-white p-6 shadow-panel">
      <h2 id="request-card-title" className="heading-3 [overflow-wrap:anywhere]">
        Send {firstName} a request
      </h2>
      <RatingLine rating={business.rating} className="mt-1" />
      <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-line pt-4">
        <span className="text-ink-soft">{from ? "Prices from" : "Price"}</span>
        <span className="price text-right text-2xl font-extrabold leading-tight text-heading">
          {from ? formatMoney(from.amount) : "Agreed with you"}
          {from?.type === "hourly" && <span className="block text-base font-medium text-ink-soft">an hour</span>}
        </span>
      </div>
      <BookLink
        booking={{ service: service.slug, pro: business.slug }}
        size="lg"
        block
        icon={<ArrowRight aria-hidden />}
        className="mt-5"
        data-testid="profile-cta"
      >
        Choose a service
      </BookLink>
      {business.emergency && (
        <EmergencyLink href={requestHref({ service: service.slug, pro: business.slug, urgency: "emergency" })} className="-ml-3 mt-3">
          Need someone now?
        </EmergencyLink>
      )}
      <p className="mt-4 text-body-sm text-ink-soft">
        Requesting is free. {firstName} accepts with an estimated day, then agrees the exact time with you by phone or message. You
        pay {firstName} directly once the work is done.
      </p>
    </section>
  );
}
