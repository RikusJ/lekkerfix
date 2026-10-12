import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Briefcase, ChevronRight, Clock, Languages, MapPin, Route, Siren, Zap } from "lucide-react";
import { getPro, getService, pros, type Pro, type Service } from "@/lib/data";
import { formatMoney } from "@/lib/config";
import { placesWithin } from "@/lib/places";
import { prosHref, requestHref } from "@/lib/urls";
import { Avatar } from "@/components/avatar";
import { replyTime } from "@/components/pro-card";
import { ServiceIcon } from "@/components/service-icon";
import { RatingLine, Stars } from "@/components/stars";
import { VerifiedBadges } from "@/components/verified-badges";

const MAX_AREAS = 12;

// Every pro is known at build time. An unknown slug waits for the full
// render, so notFound() sends a real 404 rather than a 200 shell.
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return pros.map((p) => ({ slug: p.slug }));
}

// "Plumber" -> "plumber", but "TV installer" stays as it is.
function lowerFirst(text: string) {
  return /^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text;
}

export async function generateMetadata(props: PageProps<"/pros/[slug]">): Promise<Metadata> {
  const pro = getPro((await props.params).slug);
  const service = getService(pro?.service);
  if (!pro) return { title: "Pro not found" };
  return { title: service ? `${pro.business}, ${lowerFirst(service.pro)} in ${pro.base}` : pro.business };
}

export default async function ProPage(props: PageProps<"/pros/[slug]">) {
  const pro = getPro((await props.params).slug);
  const service = getService(pro?.service);
  if (!pro || !service) notFound();

  const others = (pro.alsoServices ?? []).map((slug) => getService(slug)).filter((s): s is Service => Boolean(s));
  const nearby = placesWithin(pro, pro.radiusKm).filter((p) => p.name !== pro.base);
  const areas = nearby.slice(0, MAX_AREAS);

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
            <Avatar name={pro.name} color={pro.color} size="size-20 text-2xl" />
            <div className="min-w-0 space-y-2">
              <p className="text-sm font-medium text-brand-600">{service.pro}</p>
              <h1 className="text-3xl font-semibold tracking-tight">{pro.business}</h1>
              <p className="text-ink-soft">
                {pro.name} · based in {pro.base}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <RatingLine rating={pro.rating} count={pro.reviewCount} />
                {pro.emergency && (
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
              {[service, ...others].map((s, i) => (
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
            {pro.languages.length > 0 && (
              <p className="flex items-center gap-2 text-sm text-ink-soft">
                <Languages className="size-4 shrink-0" />
                Speaks {pro.languages.join(", ")}
              </p>
            )}
            <VerifiedBadges pro={pro} />
          </div>

          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat icon={Briefcase} label="Jobs on Fixora" value={String(pro.jobsDone)} />
            <Stat icon={Clock} label="Experience" value={`${pro.yearsExperience} years`} />
            <Stat icon={Zap} label="Usually replies" value={replyTime(pro.responseMins)} />
            <Stat icon={Route} label="Travel radius" value={`${pro.radiusKm} km`} />
          </dl>

          <section>
            <h2 className="text-xl font-semibold">About</h2>
            <p className="mt-2 text-ink-soft">{pro.bio}</p>
          </section>

          {service.fixedJobs.length > 0 && (
            <section>
              <h2 className="text-xl font-semibold">Fixed-price jobs</h2>
              <p className="mt-1 text-sm text-ink-soft">
                Book these straight away at a set price.{service.booking === "callout" && " Call-out included."}
              </p>
              <ul className="mt-4 divide-y divide-line rounded-2xl border border-line">
                {service.fixedJobs.map((j) => (
                  <li key={j.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{j.name}</p>
                      <p className="text-sm text-ink-soft">
                        {j.duration} · {j.includes}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <p className="font-semibold">{formatMoney(j.price)}</p>
                      <Link
                        href={requestHref({ service: service.slug, job: j.id, pro: pro.slug })}
                        className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-ink/85"
                      >
                        Book
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <h2 className="text-xl font-semibold">Areas covered</h2>
            <p className="mt-1 text-sm text-ink-soft">
              Travels up to {pro.radiusKm} km from {pro.base}
              {areas.length > 0 ? ", including:" : "."}
            </p>
            <ul className="mt-3 flex flex-wrap gap-2">
              <li className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1.5 text-sm font-medium text-brand-700">
                <MapPin className="size-3.5" />
                {pro.base}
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

          <section>
            <h2 className="text-xl font-semibold">Reviews</h2>
            <p className="mt-1 text-sm text-ink-soft">Only customers who booked and paid through Fixora can review.</p>
            {pro.reviews.length ? (
              <ul className="mt-4 space-y-4">
                {pro.reviews.map((r) => (
                  <li key={r.name + r.date} className="rounded-2xl border border-line p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Stars rating={r.rating} />
                      <span className="text-xs text-ink-soft">{r.date}</span>
                    </div>
                    <p className="mt-3">{r.text}</p>
                    <p className="mt-3 text-sm text-ink-soft">
                      {r.name}, {r.suburb} · {r.job}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 rounded-2xl bg-canvas p-5 text-sm text-ink-soft">No reviews yet.</p>
            )}
          </section>

          {/* Keeps the main action in reach while scrolling on a phone. */}
          <div className="sticky bottom-0 z-20 -mx-4 flex items-center justify-between gap-3 border-t border-line bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
            <div className="min-w-0">
              <p className="text-lg font-semibold leading-tight">From {formatMoney(pro.priceFrom)}</p>
              <p className="truncate text-xs text-ink-soft">{pro.priceUnit}</p>
            </div>
            <Link
              href={requestHref({ service: pro.service, pro: pro.slug })}
              className="shrink-0 rounded-full bg-brand-500 px-5 py-3 text-sm font-semibold text-white hover:bg-brand-600"
            >
              {ctaLabel(pro, service)}
            </Link>
          </div>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <BookingCard pro={pro} service={service} />
        </aside>
      </div>
    </div>
  );
}

function ctaLabel(pro: Pro, service: Service) {
  return service.booking === "visit" ? `Book ${pro.name.split(" ")[0]}` : "Request a quote";
}

function BookingCard({ pro, service }: { pro: Pro; service: Service }) {
  return (
    <div className="rounded-3xl bg-white p-6 shadow-xl shadow-ink/5 ring-1 ring-line">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-sm text-ink-soft">From</p>
          <p className="text-3xl font-semibold">{formatMoney(pro.priceFrom)}</p>
          <p className="text-sm text-ink-soft">{pro.priceUnit}</p>
        </div>
        {pro.hourlyRate ? (
          <p className="text-right text-sm text-ink-soft">
            then <span className="font-semibold text-ink">{formatMoney(pro.hourlyRate)}</span>/hour
          </p>
        ) : null}
      </div>
      <p className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
        <Clock className="size-4 shrink-0" /> Next available: {pro.nextAvailable}
      </p>
      <Link
        href={requestHref({ service: pro.service, pro: pro.slug })}
        className="mt-5 block rounded-full bg-brand-500 px-6 py-3 text-center font-semibold text-white hover:bg-brand-600"
      >
        {ctaLabel(pro, service)}
      </Link>
      {pro.emergency && (
        <Link
          href={requestHref({ service: pro.service, pro: pro.slug, urgency: "emergency" })}
          className="mt-2 flex items-center justify-center gap-2 rounded-full px-6 py-3 font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-50"
        >
          <Siren className="size-4" /> Emergency call-out
        </Link>
      )}
      <p className="mt-4 text-center text-xs text-ink-soft">
        {service.booking === "visit"
          ? "You only pay once you confirm the booking."
          : "You won't be charged until you accept a quote."}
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
