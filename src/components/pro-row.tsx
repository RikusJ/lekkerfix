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
import { tappableCardClass } from "./ui";
import type { Business } from "@/lib/types";

// A business in the results (Premium Marketplace): a white card per
// business. On a wide screen the photo, the business with what we checked,
// the rating, the distance and the lowest price line up in the same columns
// on every card, so they compare at a glance; on a phone a compact card with
// the price on the right. The whole card opens the business.

const columns = (distance: boolean) =>
  distance
    ? "lg:grid-cols-[9rem_minmax(0,1fr)_6.5rem_8.5rem_9.5rem]"
    : "lg:grid-cols-[9rem_minmax(0,1fr)_7rem_9.5rem]";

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
      className={`group grid grid-cols-[5.5rem_minmax(0,1fr)_auto] gap-x-3.5 gap-y-2 p-3 sm:p-4 lg:items-center lg:gap-x-6 ${tappableCardClass} ${columns(km !== undefined)}`}
    >
      <span className="col-start-1 row-span-2 row-start-1 aspect-square overflow-hidden rounded-input bg-sand lg:col-auto lg:row-auto lg:row-span-1 lg:aspect-[4/3]">
        {photo ? (
          <img src={photo} alt="" className="size-full object-cover" loading="lazy" />
        ) : (
          <span className="grid size-full place-items-center bg-brand-50">
            <Avatar name={business.name} color={business.color} logo={business.logo} size="size-12 text-base" />
          </span>
        )}
      </span>

      <span className="col-start-2 row-start-1 min-w-0 lg:col-auto lg:row-auto">
        <span className="block text-lg font-bold leading-snug text-heading group-hover:underline lg:text-xl">{business.name}</span>
        <span className="block text-body-sm text-ink-soft">
          {service?.pro ?? "Home services"} in {business.base}
        </span>
        {/* Wide screens: each check by name, as blue seals. */}
        <span className="mt-2.5 hidden flex-wrap gap-1.5 lg:flex">
          {checks.length ? (
            checks.map(({ icon: Icon, label }) => (
              <span key={label} className="inline-flex items-center gap-1 rounded-badge bg-seal-tint px-2 py-0.5 text-badge font-semibold text-seal-ink">
                <Icon className="size-4 shrink-0 text-seal" strokeWidth={2.25} aria-hidden />
                {label}
              </span>
            ))
          ) : (
            <span className="text-base text-ink-soft">No checks confirmed yet</span>
          )}
          {business.emergency && (
            <span className="inline-flex items-center gap-1 rounded-badge bg-alarm-tint px-2 py-0.5 text-badge font-semibold text-alarm">
              <Siren className="size-4 shrink-0" aria-hidden />
              Emergency call-outs
            </span>
          )}
        </span>
        {business.emergency && (
          <span className="mt-0.5 inline-flex items-center gap-1.5 text-body-sm font-bold text-alarm lg:hidden">
            <Siren className="size-[1.125rem] shrink-0" aria-hidden />
            Emergency
          </span>
        )}
      </span>

      <span className="col-span-2 col-start-2 row-start-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-body-sm text-ink-soft lg:contents">
        <span className="lg:text-right">
          {business.rating ? (
            <span className="inline-flex flex-wrap items-center gap-x-1 lg:justify-end">
              <Star className="size-[1.125rem] shrink-0 fill-star text-star-edge" aria-hidden />
              <span className="font-bold text-ink tabular-nums">{business.rating.average.toFixed(1)}</span>
              <span className="whitespace-nowrap lg:w-full lg:text-base">
                <span className="lg:hidden">(</span>
                {business.rating.count}
                <span className="sr-only lg:not-sr-only"> {business.rating.count === 1 ? "review" : "reviews"}</span>
                <span className="lg:hidden">)</span>
              </span>
            </span>
          ) : (
            <span className="lg:text-base">New on LekkerFix</span>
          )}
        </span>
        {km !== undefined && (
          <span className="price lg:text-right lg:text-base">
            {formatKm(km)}
            <span className="max-lg:sr-only"> away</span>
          </span>
        )}
        {checks.length > 0 && (
          <span className="inline-flex items-center gap-1 lg:hidden">
            <BadgeCheck className="size-[1.125rem] shrink-0 text-seal" strokeWidth={2.25} aria-hidden />
            {checks.length} {checks.length === 1 ? "check" : "checks"}
          </span>
        )}
      </span>

      <span className="col-start-3 row-start-1 text-right leading-tight lg:col-auto lg:row-auto lg:border-l lg:border-line lg:pl-6">
        {from ? (
          <>
            <span className="block text-base text-ink-soft">{from.type === "hourly" ? "an hour" : "from"}</span>
            <span className="price block text-xl font-extrabold text-heading lg:text-2xl">{formatMoney(from.amount)}</span>
          </>
        ) : (
          <span className="block text-base text-ink-soft">
            Price agreed
            <br />
            with you
          </span>
        )}
        {/* Looks like a button; the whole card is the link. */}
        <span
          aria-hidden
          className={`mt-3 hidden min-h-11 items-center justify-center rounded-input px-4 font-bold transition-colors lg:flex ${
            from ? "bg-brand-600 text-white group-hover:bg-brand-700" : "border-[1.5px] border-[#cbd5e1] text-heading group-hover:border-heading"
          }`}
        >
          {from ? "See prices" : "See details"}
        </span>
      </span>
    </Link>
  );
}
