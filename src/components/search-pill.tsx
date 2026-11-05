"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Search } from "lucide-react";
import { useCatalog } from "./catalog-provider";
import { LocationInput } from "./location-input";
import { ServiceSearch, type ServiceSearchValue } from "./service-search";
import { getService } from "@/lib/data";
import { locationFromText } from "@/lib/places";
import { proHref, prosHref, requestHref, whenOptions, type When } from "@/lib/urls";
import type { LocationValue } from "@/lib/types";

export type SearchValues = { what: ServiceSearchValue; where: LocationValue; when: When };

export const emptySearch: SearchValues = { what: { q: "" }, where: { label: "" }, when: "" };

// The boxes inside the bar: no border or fill of their own, the bar is
// the box.
const bare = "border-0! bg-transparent! rounded-input! shadow-none! min-h-13!";

// The search bar: what, where and when in one white box with the blue
// Search button at its end, hairlines between the parts. On phones the
// three stack with the button under them. The big one names each part
// above its box ("What do you need?"), so nobody has to guess from a
// placeholder; the header's small one keeps the names for screen readers. It sets ink text and an ink focus
// ring, so it also works on the navy hero. "lg" is the home page's big one, "sm" the
// header's. Searching opens the results (/pros); a business picked from the
// suggestions opens its page, and one of its services goes straight to
// booking it.
export function SearchPill({
  initial = emptySearch,
  size = "lg",
  idPrefix = "search",
  onSearch,
  className = "",
}: {
  initial?: SearchValues;
  size?: "lg" | "sm";
  idPrefix?: string;
  // Called after navigating, so a panel holding the pill can close.
  onSearch?: () => void;
  className?: string;
}) {
  const router = useRouter();
  const catalog = useCatalog();
  const [what, setWhat] = useState(initial.what);
  const [where, setWhere] = useState(initial.where);
  const [when, setWhen] = useState<When>(initial.when);
  const whereId = `${idPrefix}-where`;
  const large = size === "lg";

  function locationToSend(): LocationValue | undefined {
    const label = where.label.trim();
    if (!label) return undefined;
    return where.lat !== undefined && where.lng !== undefined ? { ...where, label } : locationFromText(label);
  }

  function go(value: ServiceSearchValue = what) {
    const location = locationToSend();
    if (value.pro && !value.listing) {
      router.push(proHref(value.pro, { location, when }));
    } else if (value.listing) {
      router.push(requestHref({ service: value.service, listing: value.listing, pro: value.pro, location, urgency: when || undefined }));
    } else {
      router.push(prosHref({ service: getService(catalog, value.service)?.slug, q: value.q, location, when }, catalog));
    }
    onSearch?.();
  }

  function changeWhat(value: ServiceSearchValue) {
    setWhat(value);
    // A business opens its page; a service moves on to the suburb, unless
    // it is already filled in.
    if (value.pro && !value.listing) go(value);
    else if (value.service && !where.label.trim()) document.getElementById(whereId)?.focus();
  }

  const segment = "min-w-0 md:flex-1";
  // The visible names inside the big bar: small, navy, over each box.
  const named = large ? "[&_.label]:mb-0 [&_.label]:px-4 [&_.label]:pt-2.5 [&_.label]:text-base [&_.label]:text-heading" : "";
  const divider = "max-md:border-t md:border-l border-line";

  return (
    <div
      role="search"
      aria-label="Find a business"
      className={`focus-on-light flex flex-col rounded-card border bg-white text-ink ${large ? "border-line" : "border-control [&_button[aria-label=Clear]]:hidden"} shadow-card max-md:p-2 md:flex-row md:items-center md:p-1.5 ${named} ${className}`}
    >
      <ServiceSearch
        id={`${idPrefix}-what`}
        label="What do you need?"
        placeholder={large ? "All services" : "Any service"}
        value={what}
        onChange={changeWhat}
        onSubmit={go}
        className={`${segment} md:flex-[1.3]`}
        inputClassName={bare}
        showLabel={large}
      />
      <LocationInput
        id={whereId}
        label="Where?"
        placeholder="Your suburb"
        value={where}
        onChange={setWhere}
        onSubmit={() => go()}
        className={`${segment} ${divider}`}
        inputClassName={bare}
        showLabel={large}
      />
      <div className={`${segment} ${divider}`}>
        <label htmlFor={`${idPrefix}-when`} className={large ? "label" : "sr-only"}>
          When?
        </label>
        <div className="relative">
          <CalendarDays className="pointer-events-none absolute left-4 top-1/2 size-[1.375rem] -translate-y-1/2 text-ink-soft" aria-hidden />
          <select
            id={`${idPrefix}-when`}
            value={when}
            onChange={(e) => setWhen(e.target.value as When)}
            className={`input pl-[3.125rem]! ${bare}`}
            data-testid={`${idPrefix}-when`}
          >
            {whenOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <button
        type="button"
        onClick={() => go()}
        aria-label={large ? undefined : "Search"}
        className={`flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-input bg-brand-600 font-bold text-white transition-colors hover:bg-brand-700 active:bg-brand-800 max-md:mt-2 max-md:min-h-13 max-md:w-full md:ml-1 ${
          large ? "md:min-h-16 md:self-stretch md:px-8 text-lg" : "md:size-12"
        }`}
        data-testid={`${idPrefix}-go`}
      >
        <Search className="size-[1.375rem]" strokeWidth={2.5} aria-hidden />
        <span className={large ? "" : "md:sr-only"}>Search</span>
      </button>
    </div>
  );
}

// The search a results page's address describes, to prefill the pill.
export function searchFromParams(params: URLSearchParams, catalog: ReturnType<typeof useCatalog>, read: {
  location?: LocationValue;
  when: When;
}): SearchValues {
  const q = params.get("q")?.trim() ?? "";
  const service = getService(catalog, params.get("service") ?? params.get("trade"));
  const what: ServiceSearchValue = service ? { q: q || service.name, service: service.slug } : { q };
  return { what, where: read.location ?? { label: "" }, when: read.when };
}
