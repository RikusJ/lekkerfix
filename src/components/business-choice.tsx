"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, ExternalLink, MapPin, Siren } from "lucide-react";
import { offers, pricesFor, proNoun, withDistance, type Business, type Listing, type Service } from "@/lib/data";
import { listingPrice } from "@/lib/prices";
import { useCatalog } from "./catalog-provider";
import { Avatar } from "./avatar";
import { PhotoStrip } from "./business-photos";
import { formatKm, experienceLine } from "./pro-card";
import { RatingLine } from "./rating";
import { VerifiedBadges } from "./verified-badges";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Chip } from "./ui/chip";

export type ChosenBusiness = { slug: string; listingId?: string };

type Sort = "recommended" | "price" | "distance";
const sorts: { value: Sort; label: string }[] = [
  { value: "recommended", label: "Recommended" },
  { value: "price", label: "Lowest price" },
  { value: "distance", label: "Closest" },
];

type Option = { business: Business; km?: number; covers: boolean; prices: Listing[] };

// The number a business's prices are compared by: its first set, starting
// or hourly price for this service. No set price sorts last.
function priceOf(o: Option) {
  const first = o.prices.find((l) => l.priceType !== "quote" && l.price !== null);
  return first?.price ?? Number.POSITIVE_INFINITY;
}

// Rated businesses first (more reviews count for a little more), then
// those with photos, then the closest.
function score(o: Option) {
  const r = o.business.rating;
  const rated = r ? r.average + Math.min(r.count, 20) / 40 : 0;
  const photos = o.business.cover || o.business.photos.length ? 0.5 : 0;
  return rated + photos;
}

function sortOptions(list: Option[], sort: Sort) {
  const km = (o: Option) => o.km ?? Number.POSITIVE_INFINITY;
  return [...list].sort((a, b) => {
    if (sort === "price") return priceOf(a) - priceOf(b) || km(a) - km(b);
    if (sort === "distance") return km(a) - km(b) || score(b) - score(a);
    return score(b) - score(a) || km(a) - km(b);
  });
}

// The businesses a customer can send their request to, as cards with their
// photos, rating and prices for this service. Picking one (or one of its
// prices) calls onChoose. Businesses in `exclude` (slugs) aren't shown.
export function BusinessChoice({
  service,
  point,
  chosen,
  exclude = [],
  onChoose,
  chooseLabel = "Choose",
}: {
  service: Service;
  point?: { lat: number; lng: number };
  chosen?: ChosenBusiness;
  exclude?: string[];
  onChoose: (choice: ChosenBusiness) => void;
  chooseLabel?: string;
}) {
  const catalog = useCatalog();
  const [sort, setSort] = useState<Sort>("recommended");
  const plural = proNoun(service, true);

  const all: Option[] = withDistance(
    catalog.businesses.filter((b) => offers(b, service.slug) && !exclude.includes(b.slug)),
    point,
  ).map((o) => ({ ...o, prices: pricesFor(catalog, o.business, service.slug) }));
  const near = all.filter((o) => o.covers);
  // Nobody travels this far yet: show everyone, so there is still a choice.
  const list = sortOptions(near.length ? near : all, sort);

  if (!list.length) {
    return (
      <div className="rounded-card border border-line bg-white p-5" data-testid="business-choice-empty">
        <p className="heading-3">No {plural} on LekkerFix yet</p>
        <p className="mt-1 text-ink-soft">
          We&apos;re adding new {plural} every week. Please try another service, or come back soon.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4" data-testid="business-choice">
      <div role="radiogroup" aria-label="Sort by" className="flex flex-wrap gap-2">
        {sorts.map((s) => (
          <Chip key={s.value} role="radio" selected={sort === s.value} onClick={() => setSort(s.value)}>
            {s.label}
          </Chip>
        ))}
      </div>
      {!near.length && point && (
        <p className="text-body-sm text-ink-soft">
          None of our {plural} usually travel to you yet. These are the closest; ask if they can come.
        </p>
      )}
      <ul className="flex flex-col gap-4">
        {list.map((o) => (
          <li key={o.business.id}>
            <ChoiceCard
              option={o}
              chosen={chosen?.slug === o.business.slug ? chosen : undefined}
              onChoose={onChoose}
              chooseLabel={chooseLabel}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChoiceCard({
  option,
  chosen,
  onChoose,
  chooseLabel,
}: {
  option: Option;
  chosen?: ChosenBusiness;
  onChoose: (choice: ChosenBusiness) => void;
  chooseLabel: string;
}) {
  const { business, km, prices } = option;
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const picked = Boolean(chosen);
  const pickedListing = prices.find((l) => l.id === chosen?.listingId);
  const shown = pickedListing ?? prices[0];

  return (
    <article
      className={`overflow-hidden rounded-card border-2 bg-white transition ${picked ? "border-brand-600 shadow-panel" : "border-line"}`}
      data-testid="business-option"
    >
      <PhotoStrip business={business} className="h-32 sm:h-40" />
      <div className="flex flex-col gap-3 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <Avatar name={business.name} color={business.color} logo={business.logo} size="-mt-10 size-16 text-xl ring-4 ring-white sm:-mt-12" />
          <div className="min-w-0 flex-1">
            <h3 className="text-xl font-extrabold leading-snug [overflow-wrap:anywhere]">{business.name}</h3>
            <p className="text-body-sm text-ink-soft">{business.contactName}</p>
          </div>
          {picked && (
            <Badge tone="peach" icon={<Check aria-hidden />}>
              Chosen
            </Badge>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-body-sm">
          <RatingLine rating={business.rating} />
          <span className="inline-flex items-center gap-1.5 text-ink-soft">
            <MapPin className="size-5 shrink-0" aria-hidden />
            {km !== undefined ? `${formatKm(km)} away` : business.base}
          </span>
          {business.emergency && (
            <Badge tone="alarm" icon={<Siren aria-hidden />}>
              Emergencies
            </Badge>
          )}
        </div>
        <VerifiedBadges business={business} compact />

        <div className="flex flex-col gap-3 rounded-input bg-brand-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-body-sm text-ink-soft">{shown ? shown.name : "Their price"}</p>
            <p className="price text-2xl font-extrabold" data-testid="business-option-price">
              {shown ? listingPrice(shown) : "Price agreed with you"}
            </p>
            {shown?.duration && <p className="text-body-sm text-ink-soft">{shown.duration}</p>}
          </div>
          <Button
            size="lg"
            variant={picked ? "secondary" : "primary"}
            icon={picked ? <Check /> : undefined}
            onClick={() => onChoose({ slug: business.slug, listingId: pickedListing?.id })}
            className="w-full sm:w-auto"
            aria-label={`${chooseLabel} ${business.name}`}
            data-testid="business-option-choose"
          >
            {picked ? "Chosen" : chooseLabel}
          </Button>
        </div>

        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls={detailsId}
          className="-mx-1 inline-flex min-h-12 items-center gap-1.5 self-start rounded-input px-1 font-bold text-brand-700 hover:underline"
        >
          More about them
          <ChevronDown className={`size-5 transition ${open ? "rotate-180" : ""}`} strokeWidth={2.5} aria-hidden />
        </button>
        {open && (
          <div id={detailsId} className="-mt-1 flex flex-col gap-4">
            {business.bio && <p className="whitespace-pre-line text-ink-soft">{business.bio}</p>}
            <p className="text-body-sm text-ink-soft">{experienceLine(business)}</p>
            {prices.length > 1 && (
              <div>
                <p className="label">Their prices</p>
                <ul className="divide-y divide-line rounded-input border border-line">
                  {prices.map((l) => {
                    const on = chosen?.listingId === l.id;
                    return (
                      <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold">{l.name}</span>
                          {l.duration && <span className="block text-body-sm text-ink-soft">{l.duration}</span>}
                        </span>
                        <span className="price font-bold">{listingPrice(l)}</span>
                        <Button
                          variant={on ? "secondary" : "tertiary"}
                          icon={on ? <Check /> : undefined}
                          onClick={() => onChoose({ slug: business.slug, listingId: l.id })}
                        >
                          {on ? "Chosen" : "Choose this"}
                          <span className="sr-only"> {l.name}</span>
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            <Link
              href={`/pros/${business.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 self-start font-bold text-brand-700 underline-offset-4 hover:underline"
            >
              See their full profile and reviews
              <ExternalLink className="size-5" aria-hidden />
              <span className="sr-only">(opens in a new tab)</span>
            </Link>
          </div>
        )}
      </div>
    </article>
  );
}
