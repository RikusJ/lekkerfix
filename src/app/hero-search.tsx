"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { useCatalog } from "@/components/catalog-provider";
import { ServiceSearch, type ServiceSearchValue } from "@/components/service-search";
import { LocationInput } from "@/components/location-input";
import { locationFromText } from "@/lib/places";
import { prosHref, requestHref } from "@/lib/urls";
import type { LocationValue } from "@/lib/types";

const WHERE_ID = "hero-where";
const field =
  "border-transparent bg-transparent py-3.5 font-medium hover:bg-canvas focus:border-brand-500 focus:bg-white";

// The home page search: what you need and where, both free text with
// suggestions as you type.
export function HeroSearch() {
  const router = useRouter();
  const catalog = useCatalog();
  const [what, setWhat] = useState<ServiceSearchValue>({ q: "" });
  const [where, setWhere] = useState<LocationValue>({ label: "" });

  function locationToSend(): LocationValue | undefined {
    if (where.lat !== undefined && where.lng !== undefined) return where;
    return locationFromText(where.label);
  }

  function go(value: ServiceSearchValue = what) {
    const location = locationToSend();
    if (value.listing) {
      router.push(requestHref({ service: value.service, listing: value.listing, pro: value.pro, location }));
      return;
    }
    if (value.pro) {
      router.push(`/pros/${value.pro}`);
      return;
    }
    router.push(prosHref({ q: value.q, service: value.service, location }, catalog));
  }

  function changeWhat(value: ServiceSearchValue) {
    setWhat(value);
    // Picking a pro opens their profile. Picking anything else moves on to
    // the location, unless it is already filled in.
    if (value.pro && !value.listing) go(value);
    else if (value.service && !where.label.trim()) document.getElementById(WHERE_ID)?.focus();
  }

  return (
    <div
      role="search"
      className="flex flex-col gap-1 rounded-2xl bg-white p-2 shadow-xl shadow-ink/5 ring-1 ring-line sm:flex-row sm:items-start"
    >
      <ServiceSearch
        id="hero-what"
        value={what}
        onChange={changeWhat}
        onSubmit={go}
        className="min-w-0 sm:flex-[1.2]"
        inputClassName={field}
      />
      <span className="mx-3 h-px bg-line sm:mx-0 sm:my-2.5 sm:h-9 sm:w-px" aria-hidden />
      <LocationInput
        id={WHERE_ID}
        label="Where?"
        value={where}
        onChange={setWhere}
        onSubmit={() => go()}
        className="min-w-0 sm:flex-1"
        inputClassName={field}
      />
      <button
        type="button"
        onClick={() => go()}
        className="mt-1 inline-flex items-center justify-center gap-2 rounded-xl border border-transparent bg-ink px-6 py-3.5 font-semibold text-white transition hover:bg-ink/85 sm:mt-0"
      >
        <Search className="size-5" /> Search
      </button>
    </div>
  );
}
