"use client";

/* eslint-disable @next/next/no-img-element -- photos come from /photos/<id>, already sized */
import Link from "next/link";
import { BadgeCheck, Siren, Star } from "lucide-react";
import { Avatar } from "./avatar";
import { useCatalog } from "./catalog-provider";
import { formatKm } from "./pro-card";
import { businessChecks } from "./verified-badges";
import { getService, offers } from "@/lib/data";
import { formatMoney } from "@/lib/config";
import type { Business } from "@/lib/types";

// The results as a comparison list (Workbench): on a wide screen the
// photo, the business, what we checked, the rating, the distance and the
// lowest price line up in columns under ProRowHeader; on a phone a compact
// row with the price on the right. The whole row opens the business.

const columns = (distance: boolean) =>
  distance
    ? "lg:grid-cols-[7rem_minmax(0,1fr)_13rem_7rem_6rem_8rem]"
    : "lg:grid-cols-[7rem_minmax(0,1fr)_13rem_7rem_8rem]";

export function ProRowHeader({ distance }: { distance: boolean }) {
  return (
    <div
      aria-hidden
      className={`hidden border-b-2 border-ink pb-2.5 text-base font-bold text-ink-soft lg:grid lg:gap-x-5 ${columns(distance)}`}
    >
      <span />
      <span>Business</span>
      <span>What we checked</span>
      <span className="text-right">Rating</span>
      {distance && <span className="text-right">Distance</span>}
      <span className="text-right">Prices from</span>
    </div>
  );
}

export function ProRow({
  business,
  km,
  service: forService,
  href,
}: {
  business: Business;
  km?: number;
  service?: string;
  href: string;
}) {
  const catalog = useCatalog();
  const service = getService(catalog, forService && offers(business, forService) ? forService : business.service);
  const photo = business.cover ?? business.photos[0] ?? null;
  const checks = businessChecks(business, true);
  const from = business.priceFrom;

  return (
    <Link
      href={href}
      data-testid="pro-card"
      className={`group grid grid-cols-[5.5rem_minmax(0,1fr)_auto] gap-x-3.5 gap-y-1.5 border-b border-line py-4 transition-colors hover:bg-chalk lg:items-center lg:gap-x-5 lg:py-[18px] ${columns(km !== undefined)}`}
    >
      <span className="col-start-1 row-span-2 row-start-1 aspect-square overflow-hidden rounded-badge bg-sand lg:col-auto lg:row-auto lg:row-span-1 lg:aspect-[4/3]">
        {photo ? (
          <img src={photo} alt="" className="size-full object-cover" loading="lazy" />
        ) : (
          <span className="grid size-full place-items-center">
            <Avatar name={business.name} color={business.color} logo={business.logo} size="size-12 text-base" />
          </span>
        )}
      </span>

      <span className="col-start-2 row-start-1 min-w-0 lg:col-auto lg:row-auto">
        <span className="block text-lg leading-snug font-bold [font-stretch:108%] group-hover:underline lg:text-xl">{business.name}</span>
        <span className="block text-body-sm text-ink-soft">
          {service?.pro ?? "Home services"} in {business.base}
        </span>
        {business.emergency && (
          <span className="mt-0.5 inline-flex items-center gap-1.5 text-body-sm font-bold text-alarm">
            <Siren className="size-[1.125rem] shrink-0" aria-hidden />
            <span className="lg:hidden">Emergency</span>
            <span className="max-lg:hidden">Emergency call-outs</span>
          </span>
        )}
      </span>

      <span className="col-span-2 col-start-2 row-start-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-body-sm text-ink-soft lg:contents">
        {/* Wide screens: each check by name. Phones: how many. */}
        <span className="hidden lg:grid lg:gap-1">
          {checks.length ? (
            checks.slice(0, 3).map(({ icon: Icon, label }) => (
              <span key={label} className="inline-flex items-center gap-1.5 text-base font-semibold text-ink">
                <Icon className="size-5 shrink-0 text-brass" strokeWidth={2.25} aria-hidden />
                {label}
              </span>
            ))
          ) : (
            <span className="text-base">Not checked yet</span>
          )}
        </span>
        <span className="lg:text-right">
          {business.rating ? (
            <span className="inline-flex flex-wrap items-center gap-x-1 lg:justify-end">
              <Star className="size-[1.125rem] shrink-0 fill-brass text-brass" aria-hidden />
              <span className="font-bold text-ink tabular-nums">{business.rating.average.toFixed(1)}</span>
              <span className="whitespace-nowrap lg:w-full lg:text-base">
                <span className="lg:hidden">(</span>
                {business.rating.count}
                <span className="sr-only lg:not-sr-only"> {business.rating.count === 1 ? "review" : "reviews"}</span>
                <span className="lg:hidden">)</span>
              </span>
            </span>
          ) : (
            "New"
          )}
        </span>
        {km !== undefined && <span className="price lg:text-right lg:text-ink">{formatKm(km)}</span>}
        {checks.length > 0 && (
          <span className="inline-flex items-center gap-1 lg:hidden">
            <BadgeCheck className="size-[1.125rem] shrink-0 text-brass" strokeWidth={2.25} aria-hidden />
            {checks.length} {checks.length === 1 ? "check" : "checks"}
          </span>
        )}
      </span>

      <span className="col-start-3 row-start-1 text-right leading-tight lg:col-auto lg:row-auto">
        {from ? (
          <>
            <span className="block text-base text-ink-soft">from</span>
            <span className="price block text-xl font-extrabold">{formatMoney(from.amount)}</span>
            {from.type === "hourly" && <span className="block text-base text-ink-soft">an hour</span>}
          </>
        ) : (
          <span className="block text-base text-ink-soft">
            Price agreed
            <br />
            with you
          </span>
        )}
      </span>
    </Link>
  );
}
