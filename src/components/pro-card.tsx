"use client";

import Link from "next/link";
import { MapPin, Route, Siren } from "lucide-react";
import { useCatalog } from "./catalog-provider";
import { Avatar } from "./avatar";
import { VerifiedBadges } from "./verified-badges";
import { getService } from "@/lib/data";
import { formatDate } from "@/lib/jobs";
import { businessPrice } from "@/lib/prices";
import type { Business } from "@/lib/types";

export function formatKm(km: number) {
  if (km < 1) return "Under 1 km";
  return `${km < 10 ? km.toFixed(1).replace(/\.0$/, "") : Math.round(km)} km`;
}

// "8 years experience · On LekkerFix since Oct 2026"
export function experienceLine(business: Pick<Business, "yearsExperience" | "joined">) {
  const parts = [];
  if (business.yearsExperience) {
    parts.push(`${business.yearsExperience} ${business.yearsExperience === 1 ? "year" : "years"} experience`);
  }
  parts.push(`On LekkerFix since ${formatDate(business.joined).split(" ").slice(1).join(" ")}`);
  return parts.join(" · ");
}

export function ProCard({ business, km }: { business: Business; km?: number }) {
  const catalog = useCatalog();
  const service = getService(catalog, business.service);
  const also = business.services
    .slice(1)
    .map((slug) => getService(catalog, slug)?.name)
    .filter(Boolean);
  const price = businessPrice(business);

  return (
    <article className="group relative flex flex-col gap-4 rounded-2xl border border-line bg-white p-4 transition hover:border-ink/20 hover:shadow-lg hover:shadow-ink/5 sm:flex-row sm:p-5">
      <div className="flex min-w-0 flex-1 gap-4">
        <Avatar name={business.name} color={business.color} />
        <div className="min-w-0 flex-1 space-y-2">
          <div>
            {service && (
              <p className="text-sm font-medium text-brand-600">
                {service.pro}
                {also.length > 0 && <span className="font-normal text-ink-soft"> · Also {also.join(", ")}</span>}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h3 className="text-lg font-semibold leading-snug">
                <Link href={`/pros/${business.slug}`} className="after:absolute after:inset-0">
                  {business.name}
                </Link>
              </h3>
              {business.emergency && (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">
                  <Siren className="size-3.5" />
                  Emergency call-outs
                </span>
              )}
            </div>
          </div>
          <p className="text-sm text-ink-soft">
            {business.contactName} · {experienceLine(business)}
          </p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-soft">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-4 shrink-0" />
              {km !== undefined ? `${business.base}, ${formatKm(km)} away` : `Based in ${business.base}`}
            </span>
            <span className="inline-flex items-center gap-1">
              <Route className="size-4 shrink-0" /> Travels up to {business.radiusKm} km
            </span>
          </div>
          <VerifiedBadges business={business} compact />
        </div>
      </div>
      <div className="flex shrink-0 flex-row items-end justify-between gap-3 border-t border-line pt-3 sm:w-40 sm:flex-col sm:border-0 sm:pt-0 sm:text-right">
        <div>
          <p className="text-xl font-semibold">{price.amount}</p>
          {price.note && <p className="text-xs text-ink-soft">{price.note}</p>}
        </div>
        <span className="shrink-0 text-sm font-medium text-brand-600 group-hover:underline">View profile</span>
      </div>
    </article>
  );
}
