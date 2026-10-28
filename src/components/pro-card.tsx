"use client";

import Link from "next/link";
import { ChevronRight, MapPin, Siren } from "lucide-react";
import { useCatalog } from "./catalog-provider";
import { VerifiedBadges } from "./verified-badges";
import { PhotoStrip } from "./business-photos";
import { RatingLine } from "./rating";
import { Badge } from "./ui/badge";
import { cardLinkClass, tappableCardClass } from "./ui/card";
import { getService, listingsOf, offers, pricesFor } from "@/lib/data";
import { formatDate } from "@/lib/jobs";
import { listingPrice } from "@/lib/prices";
import type { Business } from "@/lib/types";

export function formatKm(km: number) {
  if (km < 1) return "Under 1 km";
  return `${km < 10 ? km.toFixed(1).replace(/\.0$/, "") : Math.round(km)} km`;
}

// "8 years experience · On LekkerFix since Oct 2026"
export function experienceLine(
  business: Pick<Business, "yearsExperience" | "joined">,
) {
  const parts = [];
  if (business.yearsExperience) {
    parts.push(
      `${business.yearsExperience} ${business.yearsExperience === 1 ? "year" : "years"} experience`,
    );
  }
  parts.push(
    `On LekkerFix since ${formatDate(business.joined).split(" ").slice(1).join(" ")}`,
  );
  return parts.join(" · ");
}

// A business in a list, like a venue on Fresha: big photos, the name,
// rating and area, then a few of its services with their prices. The whole
// card opens their page (the name's link stretches over it), keeping where
// and when the customer searched for.
export function ProCard({
  business,
  km,
  service: forService,
  href = `/pros/${business.slug}`,
}: {
  business: Business;
  km?: number;
  // The service searched for, whose prices come first.
  service?: string;
  href?: string;
}) {
  const catalog = useCatalog();
  const service = getService(catalog, forService && offers(business, forService) ? forService : business.service);
  const all = listingsOf(catalog, business);
  const first = service ? pricesFor(catalog, business, service.slug) : [];
  const shown = [...first, ...all.filter((l) => !first.includes(l))].slice(0, 3);

  return (
    <article className={`group overflow-hidden ${tappableCardClass}`} data-testid="pro-card">
      <div className="relative">
        <PhotoStrip business={business} className="h-44 sm:h-52" />
        {business.emergency && (
          <Badge tone="alarm" icon={<Siren aria-hidden />} className="absolute left-3 top-3 shadow-card">
            Emergency call-outs
          </Badge>
        )}
      </div>
      <div className="p-4 sm:p-5">
        <h3 className="text-xl font-extrabold leading-snug">
          <Link href={href} data-card-link className={cardLinkClass}>
            {business.name}
          </Link>
        </h3>
        <RatingLine rating={business.rating} className="mt-1 text-body-sm" />
        <p className="mt-1 flex items-center gap-1.5 text-body-sm text-ink-soft">
          <MapPin className="size-5 shrink-0" aria-hidden />
          {km !== undefined ? `${business.base} · ${formatKm(km)} away` : business.base}
          {service && <span className="font-semibold text-brand-700"> · {service.pro}</span>}
        </p>
        <div className="mt-2">
          <VerifiedBadges business={business} compact />
        </div>
        {shown.length > 0 ? (
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {shown.map((l) => (
              <li key={l.id} className="flex items-start justify-between gap-4 py-2.5">
                <span className="min-w-0">
                  <span className="block font-semibold leading-snug">{l.name}</span>
                  {l.duration && <span className="block text-body-sm text-ink-soft">{l.duration}</span>}
                </span>
                <span className="price shrink-0 font-bold">{listingPrice(l)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 border-t border-line pt-3 text-body-sm text-ink-soft">Prices agreed with you before any work starts.</p>
        )}
        <p className="mt-2 inline-flex items-center gap-1 text-body-sm font-bold text-brand-700 group-hover:underline">
          {all.length > shown.length ? `See all ${all.length} services` : "See their page"}
          <ChevronRight className="size-5" strokeWidth={2.5} aria-hidden />
        </p>
      </div>
    </article>
  );
}
