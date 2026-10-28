"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, Search } from "lucide-react";
import { useCatalog } from "@/components/catalog-provider";
import { ServiceSearch, type ServiceSearchValue } from "@/components/service-search";
import { LocationInput } from "@/components/location-input";
import { Button, TrustLine, cardClass } from "@/components/ui";
import { locationFromText } from "@/lib/places";
import { proHref, prosHref, requestHref, whenOptions, type When } from "@/lib/urls";
import type { LocationValue } from "@/lib/types";

const WHERE_ID = "hero-where";

// The home page's main action, like Fresha's search: what you need, where
// and when, then the businesses that do it there (/pros). Nothing here is
// required; the results page asks for what's missing.
export function HeroSearch({ className = "" }: { className?: string }) {
  const router = useRouter();
  const catalog = useCatalog();
  const [what, setWhat] = useState<ServiceSearchValue>({ q: "" });
  const [where, setWhere] = useState<LocationValue>({ label: "" });
  const [when, setWhen] = useState<When>("");

  function locationToSend(): LocationValue | undefined {
    if (where.lat !== undefined && where.lng !== undefined) return where;
    return locationFromText(where.label);
  }

  function go(value: ServiceSearchValue = what) {
    const location = locationToSend();
    // A business picked from the suggestions opens their page; one of
    // their listings goes straight to booking it.
    if (value.pro && !value.listing) {
      router.push(proHref(value.pro, { location, when }));
      return;
    }
    if (value.listing) {
      router.push(requestHref({ service: value.service, listing: value.listing, pro: value.pro, location, urgency: when || undefined }));
      return;
    }
    router.push(prosHref({ service: value.service, q: value.q, location, when }, catalog));
  }

  function changeWhat(value: ServiceSearchValue) {
    setWhat(value);
    // Picking a business opens their page. Picking anything else moves
    // on to the suburb, unless it is already filled in.
    if (value.pro && !value.listing) go(value);
    else if (value.service && !where.label.trim()) document.getElementById(WHERE_ID)?.focus();
  }

  return (
    <div
      role="search"
      aria-label="Find a pro"
      className={cardClass({ panel: true, padding: "lg", className: `shadow-hero! ${className}` })}
    >
      <div className="grid gap-4">
        <ServiceSearch id="hero-what" label="What do you need?" value={what} onChange={changeWhat} onSubmit={go} showLabel className="min-w-0" />
        <div className="grid gap-4 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:grid-cols-1 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <LocationInput
            id={WHERE_ID}
            label="Where?"
            value={where}
            onChange={setWhere}
            onSubmit={() => go()}
            showLabel
            className="min-w-0"
          />
          <label className="block min-w-0">
            <span className="label">When?</span>
            <span className="relative block">
              <Clock className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-soft" aria-hidden />
              <select value={when} onChange={(e) => setWhen(e.target.value as When)} className="input pl-12" data-testid="hero-when">
                {whenOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </span>
          </label>
        </div>
      </div>
      <Button size="lg" block icon={<Search aria-hidden />} onClick={() => go()} className="mt-5" data-testid="hero-ask">
        Search
      </Button>
      <TrustLine className="mt-4" />
    </div>
  );
}
