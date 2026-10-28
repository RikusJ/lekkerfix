"use client";

import Link from "next/link";
import { Siren, Star } from "lucide-react";
import { useCatalog } from "./catalog-provider";
import { PhotoCarousel } from "./business-photos";
import { getService, offers } from "@/lib/data";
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

// A business in a list, like a venue on Fresha: big photos to swipe
// through, then the name with its rating, how far away it is, and what it
// does. The whole card opens their page, keeping where and when the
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

  return (
    <Link href={href} className="group block min-w-0 rounded-[20px] focus-visible:outline-offset-4" data-testid="pro-card">
      <PhotoCarousel business={business}>
        {business.emergency && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-badge font-bold text-alarm shadow-card">
            <Siren className="size-4" aria-hidden /> Emergency
          </span>
        )}
      </PhotoCarousel>
      <div className="mt-3 flex items-start justify-between gap-3">
        <h3 className="min-w-0 text-lg font-bold leading-snug group-hover:underline">{business.name}</h3>
        {business.rating && (
          <span className="flex shrink-0 items-center gap-1 font-bold">
            <Star className="size-[1.125rem] fill-amber-500 text-amber-600" aria-hidden />
            {business.rating.average.toFixed(1)}
          </span>
        )}
      </div>
      <p className="text-body-sm text-ink-soft">
        {km !== undefined ? `${formatKm(km)} · ` : ""}
        {business.base}
      </p>
      <p className="text-body-sm text-ink-soft">
        {service?.pro ?? "Home services"}
        {" · "}
        {business.rating ? `${business.rating.count} ${business.rating.count === 1 ? "review" : "reviews"}` : "No reviews yet"}
      </p>
    </Link>
  );
}
