"use client";

import Link from "next/link";
import { BadgeCheck, Siren, Star } from "lucide-react";
import { useCatalog } from "./catalog-provider";
import { PhotoCarousel } from "./business-photos";
import { businessChecks } from "./verified-badges";
import { tappableCardClass } from "./ui";
import { getService, offers } from "@/lib/data";
import { formatMoney } from "@/lib/config";
import { formatDate } from "@/lib/jobs";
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

// A business as a card (the home page's checked businesses): photos of
// their work to swipe through, how many checks LekkerFix confirmed, then the
// name, what they do and where, the rating, and their lowest price lined up
// at the bottom. The whole card opens their page, keeping where and when the
// customer searched for.
export function ProCard({
  business,
  km,
  service: forService,
  href = `/pros/${business.slug}`,
}: {
  business: Business;
  km?: number;
  // The service searched for, named on the card when the business does it.
  service?: string;
  href?: string;
}) {
  const catalog = useCatalog();
  const service = getService(catalog, forService && offers(business, forService) ? forService : business.service);
  const checks = businessChecks(business, true);
  const from = business.priceFrom;

  return (
    <Link
      href={href}
      className={`group flex h-full min-w-0 flex-col overflow-hidden ${tappableCardClass} focus-visible:outline-offset-4`}
      data-testid="pro-card"
    >
      <PhotoCarousel business={business} className="aspect-[4/3] rounded-none!">
        <span className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {checks.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-badge bg-white px-2 py-0.5 text-badge font-bold text-seal-ink shadow-card">
              <BadgeCheck className="size-4 text-seal" strokeWidth={2.25} aria-hidden />
              {checks.length === 1 ? checks[0].label : `${checks.length} checks`}
            </span>
          )}
          {business.emergency && (
            <span className="inline-flex items-center gap-1 rounded-badge bg-white px-2 py-0.5 text-badge font-bold text-alarm shadow-card">
              <Siren className="size-4" aria-hidden /> Emergency
            </span>
          )}
        </span>
      </PhotoCarousel>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-lg font-bold leading-snug text-heading group-hover:underline">{business.name}</h3>
        <p className="text-body-sm text-ink-soft">
          {service?.pro ?? "Home services"} in {business.base}
        </p>
        {km !== undefined && <p className="text-body-sm text-ink-soft">{formatKm(km)} away</p>}
        <span className="block h-3 shrink-0" aria-hidden />
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-line pt-3">
          <span className="flex flex-wrap items-center gap-x-1 text-body-sm text-ink-soft">
            {business.rating ? (
              <>
                <Star className="size-[1.125rem] fill-star text-star-edge" aria-hidden />
                <span className="font-bold text-ink tabular-nums">{business.rating.average.toFixed(1)}</span>
                <span>
                  ({business.rating.count} {business.rating.count === 1 ? "review" : "reviews"})
                </span>
              </>
            ) : (
              "New on LekkerFix"
            )}
          </span>
          <span className="text-right leading-tight">
            {from ? (
              <>
                <span className="block text-base text-ink-soft">{from.type === "hourly" ? "an hour" : "from"}</span>
                <span className="price block text-xl font-extrabold text-heading">{formatMoney(from.amount)}</span>
              </>
            ) : (
              <span className="block text-base text-ink-soft">Price agreed with you</span>
            )}
          </span>
        </div>
      </div>
    </Link>
  );
}
