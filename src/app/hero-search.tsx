"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { ServiceSearch, type ServiceSearchValue } from "@/components/service-search";
import { LocationInput } from "@/components/location-input";
import { Button, TrustLine, cardClass } from "@/components/ui";
import { locationFromText } from "@/lib/places";
import { requestHref } from "@/lib/urls";
import type { LocationValue } from "@/lib/types";

const WHERE_ID = "hero-where";
// The box keeps room on the right for its clear button, which only shows
// once something is typed: until then the placeholder may use that room.
const field = "placeholder-shown:pr-4!";

// The home page's main action: what you need and where, both free text with
// suggestions as you type. "Ask for help" opens the request form with both
// filled in; nothing here is required, the form asks for what's missing.
export function HeroSearch({ className = "" }: { className?: string }) {
  const router = useRouter();
  const [what, setWhat] = useState<ServiceSearchValue>({ q: "" });
  const [where, setWhere] = useState<LocationValue>({ label: "" });

  function locationToSend(): LocationValue | undefined {
    if (where.lat !== undefined && where.lng !== undefined) return where;
    return locationFromText(where.label);
  }

  function go(value: ServiceSearchValue = what) {
    const location = locationToSend();
    // A business picked from the suggestions opens their profile; one of
    // their listings opens the form to book it.
    if (value.pro && !value.listing) {
      router.push(`/pros/${value.pro}`);
      return;
    }
    router.push(
      requestHref({
        service: value.service,
        listing: value.listing,
        pro: value.pro,
        q: value.listing ? undefined : value.q,
        location,
      }),
    );
  }

  function changeWhat(value: ServiceSearchValue) {
    setWhat(value);
    // Picking a business opens their profile. Picking anything else moves
    // on to the suburb, unless it is already filled in.
    if (value.pro && !value.listing) go(value);
    else if (value.service && !where.label.trim()) document.getElementById(WHERE_ID)?.focus();
  }

  return (
    <div
      role="search"
      aria-label="Ask for help"
      className={cardClass({ panel: true, padding: "lg", className: `shadow-hero! ${className}` })}
    >
      {/* Side by side where both fields have room: a tablet, where the hero is
          one column, and a wide desktop. */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <ServiceSearch id="hero-what" value={what} onChange={changeWhat} onSubmit={go} showLabel className="min-w-0" inputClassName={field} />
        <LocationInput
          id={WHERE_ID}
          label="Your suburb"
          value={where}
          onChange={setWhere}
          onSubmit={() => go()}
          showLabel
          className="min-w-0"
          inputClassName={field}
        />
      </div>
      <Button size="lg" block icon={<ArrowRight aria-hidden />} onClick={() => go()} className="mt-5" data-testid="hero-ask">
        Ask for help
      </Button>
      <TrustLine className="mt-4" />
    </div>
  );
}
