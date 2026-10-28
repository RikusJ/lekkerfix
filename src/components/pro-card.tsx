"use client";

import Link from "next/link";
import { ChevronRight, MapPin, Route, Siren } from "lucide-react";
import { useCatalog } from "./catalog-provider";
import { Avatar } from "./avatar";
import { VerifiedBadges } from "./verified-badges";
import { PhotoStrip } from "./business-photos";
import { RatingLine } from "./rating";
import { Badge } from "./ui/badge";
import { cardLinkClass, tappableCardClass } from "./ui/card";
import { getService } from "@/lib/data";
import { formatDate } from "@/lib/jobs";
import { businessPrice } from "@/lib/prices";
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

// A business in a list. The whole card opens their profile (the name's link
// stretches over it).
export function ProCard({ business, km }: { business: Business; km?: number }) {
  const catalog = useCatalog();
  const service = getService(catalog, business.service);
  const also = business.services
    .slice(1)
    .map((slug) => getService(catalog, slug)?.name)
    .filter(Boolean);
  const price = businessPrice(business);

  return (
    <article className={`group overflow-hidden ${tappableCardClass}`}>
      {(business.cover || business.photos.length > 0) && (
        <PhotoStrip business={business} className="h-32 sm:h-36" />
      )}
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:p-5">
        {/* On a phone the avatar sits beside the name only, so the details
          below get the card's full width. */}
        <div className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2.5 sm:items-start">
          <Avatar
            name={business.name}
            color={business.color}
            logo={business.logo}
          />
          <div className="min-w-0">
            {service && (
              <p className="text-body-sm font-bold text-brand-700">
                {service.pro}
                {also.length > 0 && (
                  <span className="font-medium text-ink-soft">
                    {" "}
                    · Also {also.join(", ")}
                  </span>
                )}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <h3 className="text-xl font-extrabold leading-snug">
                <Link
                  href={`/pros/${business.slug}`}
                  data-card-link
                  className={cardLinkClass}
                >
                  {business.name}
                </Link>
              </h3>
              {business.emergency && (
                <Badge tone="alarm" icon={<Siren aria-hidden />}>
                  Emergency call-outs
                </Badge>
              )}
            </div>
          </div>
          <div className="col-span-2 min-w-0 space-y-2.5 sm:col-span-1 sm:col-start-2">
            <RatingLine rating={business.rating} className="text-body-sm" />
            <p className="text-body-sm text-ink-soft">
              {business.contactName} · {experienceLine(business)}
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-body-sm text-ink-soft">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-5 shrink-0" aria-hidden />
                {km !== undefined
                  ? `${business.base}, ${formatKm(km)} away`
                  : `Based in ${business.base}`}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Route className="size-5 shrink-0" aria-hidden /> Travels up to{" "}
                {business.radiusKm} km
              </span>
            </div>
            <VerifiedBadges business={business} compact />
          </div>
        </div>
        <div className="flex shrink-0 flex-row items-end justify-between gap-3 border-t border-line pt-3 sm:w-44 sm:flex-col sm:border-0 sm:pt-0 sm:text-right">
          <div>
            <p className="price text-xl font-extrabold">{price.amount}</p>
            {price.note && (
              <p className="text-badge text-ink-soft">{price.note}</p>
            )}
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 text-body-sm font-bold text-brand-700 group-hover:underline">
            See their profile
            <ChevronRight className="size-5" strokeWidth={2.5} aria-hidden />
          </span>
        </div>
      </div>
    </article>
  );
}
