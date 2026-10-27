"use client";

import { useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, ChevronDown, MapPinOff, Search, SearchX, Siren, Users } from "lucide-react";
import { useCatalog } from "@/components/catalog-provider";
import { ServiceSearch, type ServiceSearchValue } from "@/components/service-search";
import { LocationInput } from "@/components/location-input";
import { ProCard } from "@/components/pro-card";
import { ServiceIcon, ServiceIconDisc } from "@/components/service-icon";
import { Button, ButtonLink, CardLink, Chip, ChipLink, EmptyState, Notice, cardClass, chipClass } from "@/components/ui";
import {
  getService,
  groups,
  offers,
  proNoun,
  servicesInGroup,
  withDistance,
  type Business,
  type BusinessWithDistance,
  type Catalog,
  type Service,
} from "@/lib/data";
import { locationFromText, placeAt, suggestPlaces } from "@/lib/places";
import { closestServices, matchBusinesses, matchServices, popularServices } from "@/lib/search";
import { prosHref, readLocation, requestHref, type ProsQuery } from "@/lib/urls";
import type { LocationValue } from "@/lib/types";

const sorts = {
  recommended: "Recommended",
  nearest: "Nearest",
  rating: "Top rated",
  price: "Lowest price",
  newest: "Newest",
} as const;
type Sort = keyof typeof sorts;

// Customers' ratings, the checks we've confirmed, and whether they list
// prices and show photos; once we know where the job is, distance too: a
// business 3 km away beats an equal one 15 km away.
function recommendScore({ business, km }: BusinessWithDistance) {
  const checks = Object.values(business.checks).filter(Boolean).length;
  const priced = business.priceFrom ? 0.5 : 0;
  const photos = business.cover || business.photos.length ? 0.5 : 0;
  const rating = business.rating ? (business.rating.average - 3) * 0.5 * Math.min(1, business.rating.count / 5) : 0;
  return (1 + checks * 0.25 + priced + photos + rating) / (1 + (km ?? 0) / 10);
}

const ratingOf = (r: BusinessWithDistance) => r.business.rating?.average ?? 0;

const compare: Record<Sort, (a: BusinessWithDistance, b: BusinessWithDistance) => number> = {
  recommended: (a, b) => recommendScore(b) - recommendScore(a),
  nearest: (a, b) => (a.km ?? 0) - (b.km ?? 0),
  rating: (a, b) => ratingOf(b) - ratingOf(a) || (b.business.rating?.count ?? 0) - (a.business.rating?.count ?? 0),
  price: (a, b) => (a.business.priceFrom?.amount ?? Infinity) - (b.business.priceFrom?.amount ?? Infinity),
  newest: (a, b) => b.business.joined.localeCompare(a.business.joined),
};

const FALLBACK_COUNT = 6;
// Service chips shown before "More services".
const QUICK_SERVICES = 6;

function coords(location?: LocationValue) {
  return location?.lat !== undefined && location.lng !== undefined
    ? { lat: location.lat, lng: location.lng }
    : undefined;
}

export function ProSearch() {
  const params = useSearchParams();
  const router = useRouter();
  const catalog = useCatalog();

  const q = params.get("q")?.trim() ?? "";
  // "trade" is the older name for "service", still in old links and bookmarks.
  const service = getService(catalog, params.get("service") ?? params.get("trade"));
  const location = readLocation(params);
  const point = coords(location);
  const emergency = params.get("emergency") === "1";
  const sortParam = params.get("sort") ?? "";
  const sort: Sort =
    Object.hasOwn(sorts, sortParam) && (sortParam !== "nearest" || point) ? (sortParam as Sort) : "recommended";

  const current: ProsQuery = {
    q,
    service: service?.slug,
    location,
    emergency,
    sort: sort === "recommended" ? undefined : sort,
  };
  const href = (patch: ProsQuery) => prosHref({ ...current, ...patch });

  // Which services the results are for, best match first.
  const matches = q ? matchServices(catalog, q).map((m) => m.service) : [];
  const chips = service && !matches.some((s) => s.slug === service.slug) ? [service, ...matches] : matches;
  const inView: Service[] = service ? [service] : matches;
  // Nothing matches a service: maybe it's a business's name ("Thabo").
  const named: Business[] = q && !inView.length ? matchBusinesses(catalog, q).map((m) => m.business) : [];
  const noMatch = Boolean(q) && !inView.length && !named.length;

  const all = catalog.businesses;
  const list = named.length
    ? named
    : inView.length
      ? all.filter((b) => inView.some((s) => offers(b, s.slug)))
      : noMatch
        ? []
        : all;
  const emergencyOffered = inView.length ? inView.some((s) => s.emergency) : !named.length;
  const filtered = emergency && emergencyOffered ? list.filter((p) => p.emergency) : list;

  // With a location, only pros who travel there. If nobody does, the
  // closest few instead. Pros found by name are always shown.
  const measured = withDistance(filtered, point);
  const covering = named.length ? measured : measured.filter((r) => r.covers);
  const fallback = Boolean(point) && !covering.length && measured.length > 0;
  const rows = fallback ? [...measured].sort(compare.nearest).slice(0, FALLBACK_COUNT) : covering;
  // Pros for the best-matching service first, then the chosen order within
  // each service, so a loose extra match ("Window cleaning" for "solar")
  // never outranks the main one.
  const relevance = (r: BusinessWithDistance) => {
    const i = inView.findIndex((s) => offers(r.business, s.slug));
    return i < 0 ? inView.length : i;
  };
  const order = fallback && sort === "recommended" ? compare.nearest : compare[sort];
  if (!named.length) rows.sort((a, b) => relevance(a) - relevance(b) || order(a, b));

  const placeName = location && point ? placeAt(location.label, point).name : undefined;
  const unknownPlace = location && !point ? location : undefined;

  // "3 plumbers near Rondebosch", "2 pros for Plumbing and Electrical",
  // "1 pro named “Thabo”".
  const n = rows.length;
  const closest = fallback ? "closest " : "";
  const heading = named.length ? (
    <>
      {n} {n === 1 ? "pro" : "pros"} named <span className="break-words">“{q}”</span>
    </>
  ) : inView.length === 1 ? (
    <>
      {n} {closest}
      {proNoun(inView[0], n !== 1)}
    </>
  ) : inView.length === 2 ? (
    <>
      {n} {closest}pros for {inView[0].name} and {inView[1].name}
    </>
  ) : (
    <>
      {n} {closest}
      {n === 1 ? "pro" : "pros"}
    </>
  );

  const emptyTitle = !all.length
    ? "No pros are listed yet"
    : emergency && emergencyOffered
      ? "No pros with emergency call-outs match yet"
      : inView.length === 1
        ? `No pros for ${inView[0].name} yet`
        : "No pros match your search yet";

  return (
    <div className="mt-8">
      <SearchBar q={q} service={service} location={location} emergency={emergency} sort={current.sort} />

      {unknownPlace && <UnknownPlace label={unknownPlace.label} href={href} />}

      {!q && <ServiceChips catalog={catalog} selected={service} href={href} />}

      {q && chips.length > 0 && (
        <div className="mt-6">
          <p className="font-bold" id="results-for">
            Showing results for
          </p>
          <ul className="mt-2 flex flex-wrap gap-2" aria-labelledby="results-for">
            {chips.map((s) => (
              <li key={s.slug}>
                <ChipLink
                  href={href({ service: service?.slug === s.slug ? undefined : s.slug })}
                  replace
                  scroll={false}
                  selected={!service || service.slug === s.slug}
                  icon={<ServiceIcon icon={s.icon} />}
                >
                  {s.name}
                </ChipLink>
              </li>
            ))}
          </ul>
        </div>
      )}

      {noMatch ? (
        <NoMatch catalog={catalog} query={q} location={location} href={href} />
      ) : (
        <>
          <div className="mt-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-t border-line pt-6">
            <h2 className={`heading-3 min-w-0 ${n > 0 ? "" : "sr-only"}`} aria-live="polite">
              {n > 0 && (
                <>
                  {heading}
                  {placeName && !fallback && <> near {placeName}</>}
                </>
              )}
            </h2>
            <Filters
              emergency={emergency}
              emergencyOffered={emergencyOffered}
              sort={sort}
              canSortByDistance={Boolean(point)}
              onChange={(patch) => router.replace(href(patch), { scroll: false })}
            />
          </div>

          {fallback && placeName && (
            <Notice tone="sand" icon={<MapPinOff />} className="mt-4">
              No one lists {placeName} in their area yet. These are the closest.
            </Notice>
          )}

          {n > 0 ? (
            <div className="mt-5 grid gap-4">
              {rows.map((r) => (
                <ProCard key={r.business.slug} business={r.business} km={r.km} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Users />}
              title={emptyTitle}
              className="mt-5"
              actions={
                <>
                  <ButtonLink
                    href={requestHref({
                      service: inView.length === 1 ? inView[0].slug : undefined,
                      q: q || undefined,
                      location,
                      urgency: emergency ? "emergency" : undefined,
                    })}
                    size="lg"
                    icon={<ArrowRight aria-hidden />}
                    data-testid="pros-empty-ask"
                  >
                    Ask for help
                  </ButtonLink>
                  {emergency && (
                    <ButtonLink href={href({ emergency: false })} replace scroll={false} variant="secondary" size="lg">
                      Show all pros
                    </ButtonLink>
                  )}
                </>
              }
            >
              Ask for help anyway. Your request goes to every business that covers your area, including new ones as
              they join.
            </EmptyState>
          )}
        </>
      )}
    </div>
  );
}

// The emergency filter and sort order. They show the new value straight
// away, while the URL (which drives the results) catches up.
function Filters({
  emergency,
  emergencyOffered,
  sort,
  canSortByDistance,
  onChange,
}: {
  emergency: boolean;
  emergencyOffered: boolean;
  sort: Sort;
  canSortByDistance: boolean;
  onChange: (patch: ProsQuery) => void;
}) {
  const [shown, setShown] = useState({ emergency, sort });
  const [synced, setSynced] = useState({ emergency, sort });
  if (synced.emergency !== emergency || synced.sort !== sort) {
    setSynced({ emergency, sort });
    setShown({ emergency, sort });
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {emergencyOffered && (
        <Chip
          selected={shown.emergency}
          icon={<Siren className="text-alarm" aria-hidden />}
          onClick={() => {
            const next = !shown.emergency;
            setShown((v) => ({ ...v, emergency: next }));
            onChange({ emergency: next });
          }}
          data-testid="filter-emergency"
        >
          Emergency call-outs
        </Chip>
      )}
      <label className="flex items-center gap-2.5">
        <span className="font-bold">Sort by</span>
        <select
          value={shown.sort}
          onChange={(e) => {
            const next = e.target.value as Sort;
            setShown((v) => ({ ...v, sort: next }));
            onChange({ sort: next === "recommended" ? undefined : next });
          }}
          className="input min-h-12 w-auto py-2"
          data-testid="filter-sort"
        >
          {Object.entries(sorts)
            .filter(([value]) => value !== "nearest" || canSortByDistance)
            .map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
        </select>
      </label>
    </div>
  );
}

function initialWhat(q: string, service?: Service): ServiceSearchValue {
  if (!service) return { q };
  return { q: q || service.name, service: service.slug };
}

// What and where, prefilled from the URL. Searching updates the URL, which
// updates the results.
function SearchBar({
  q,
  service,
  location,
  emergency,
  sort,
}: {
  q: string;
  service?: Service;
  location?: LocationValue;
  emergency: boolean;
  sort?: string;
}) {
  const router = useRouter();
  const catalog = useCatalog();
  const [what, setWhat] = useState(() => initialWhat(q, service));
  const [where, setWhere] = useState<LocationValue>(() => location ?? { label: "" });

  // Follow the URL when it changes from outside the bar (a chip, a link,
  // the back button).
  const urlKey = JSON.stringify([q, service?.slug, location]);
  const [synced, setSynced] = useState(urlKey);
  if (synced !== urlKey) {
    setSynced(urlKey);
    setWhat(initialWhat(q, service));
    setWhere(location ?? { label: "" });
  }

  function locationToSend(): LocationValue | undefined {
    const label = where.label.trim();
    if (!label) return undefined;
    return coords(where) ? { ...where, label } : locationFromText(label);
  }

  function go(value: ServiceSearchValue = what) {
    const next = locationToSend();
    if (value.listing) {
      router.push(requestHref({ service: value.service, listing: value.listing, pro: value.pro, location: next }));
      return;
    }
    if (value.pro) {
      router.push(`/pros/${value.pro}`);
      return;
    }
    router.replace(
      prosHref(
        {
          q: value.q,
          service: getService(catalog, value.service)?.slug,
          location: next,
          emergency,
          sort: sort === "nearest" && !coords(next) ? undefined : sort,
        },
        catalog,
      ),
      { scroll: false },
    );
  }

  return (
    <div role="search" aria-label="Find a pro" className={cardClass({ panel: true, padding: "md" })}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end">
        <ServiceSearch
          id="pros-what"
          value={what}
          onChange={setWhat}
          onSubmit={go}
          submitOnPick
          showLabel
          className="min-w-0"
        />
        <LocationInput
          id="pros-where"
          label="Your suburb"
          value={where}
          onChange={setWhere}
          onSubmit={() => go()}
          showLabel
          className="min-w-0"
        />
        <Button size="lg" icon={<Search aria-hidden />} onClick={() => go()} className="sm:col-span-2 lg:col-span-1" data-testid="pros-search">
          Search
        </Button>
      </div>
    </div>
  );
}

// Browsing without a search: all services, the most-asked ones, and the
// rest a tap away under "More services".
function ServiceChips({
  catalog,
  selected,
  href,
}: {
  catalog: Catalog;
  selected?: Service;
  href: (patch: ProsQuery) => string;
}) {
  const [open, setOpen] = useState(false);
  const quick = popularServices(catalog, QUICK_SERVICES);
  if (selected && !quick.includes(selected)) quick.unshift(selected);
  const chip = (s: Service) => (
    <li key={s.slug}>
      <ChipLink
        href={href({ service: selected?.slug === s.slug ? undefined : s.slug })}
        replace
        scroll={false}
        selected={selected?.slug === s.slug}
        icon={<ServiceIcon icon={s.icon} />}
      >
        {s.name}
      </ChipLink>
    </li>
  );

  return (
    <nav aria-label="Services" className="mt-6">
      <ul className="flex flex-wrap gap-2">
        <li>
          <ChipLink href={href({ service: undefined })} replace scroll={false} selected={!selected}>
            All services
          </ChipLink>
        </li>
        {quick.map(chip)}
        <li>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="more-services"
            onClick={() => setOpen((o) => !o)}
            className={chipClass(false)}
            data-testid="more-services"
          >
            {open ? "Fewer services" : "More services"}
            <ChevronDown className={`transition ${open ? "rotate-180" : ""}`} aria-hidden />
          </button>
        </li>
      </ul>
      <div id="more-services" hidden={!open}>
        {groups.map((g) => {
          const rest = servicesInGroup(catalog, g.slug).filter((s) => !quick.includes(s));
          if (!rest.length) return null;
          return (
            <div key={g.slug} className="mt-5">
              <h2 className="text-lg font-bold" id={`more-${g.slug}`}>
                {g.name}
              </h2>
              <ul className="mt-2 flex flex-wrap gap-2" aria-labelledby={`more-${g.slug}`}>
                {rest.map(chip)}
              </ul>
            </div>
          );
        })}
      </div>
    </nav>
  );
}

function UnknownPlace({ label, href }: { label: string; href: (patch: ProsQuery) => string }) {
  const suggestions = suggestPlaces(label, 3);
  return (
    <Notice tone="peach" icon={<MapPinOff />} className="mt-4">
      <p className="[overflow-wrap:anywhere]">
        We couldn&apos;t find “{label}”, so these pros aren&apos;t filtered by distance.
        {suggestions.length > 0 && " Did you mean:"}
      </p>
      {suggestions.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {suggestions.map((p) => (
            <li key={p.name}>
              <ChipLink href={href({ location: { label: p.name, lat: p.lat, lng: p.lng } })} replace scroll={false}>
                {p.name}
              </ChipLink>
            </li>
          ))}
        </ul>
      )}
    </Notice>
  );
}

function NoMatch({
  catalog,
  query,
  location,
  href,
}: {
  catalog: Catalog;
  query: string;
  location?: LocationValue;
  href: (patch: ProsQuery) => string;
}) {
  const closest = closestServices(catalog, query, 6);
  const title: ReactNode = <span className="[overflow-wrap:anywhere]">We couldn&apos;t find “{query}”</span>;
  return (
    <div className="mt-8">
      <EmptyState
        icon={<SearchX />}
        title={title}
        actions={
          <ButtonLink href={requestHref({ q: query, location })} size="lg" icon={<ArrowRight aria-hidden />}>
            Ask for help anyway
          </ButtonLink>
        }
      >
        Not in our list? Ask for help anyway and local businesses who take on odd jobs will reply.
      </EmptyState>
      <h2 className="heading-3 mt-10">
        {closest.close ? "The closest services on LekkerFix" : "The services people ask for most"}
      </h2>
      <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {closest.list.map((s) => (
          <li key={s.slug} className="flex min-w-0">
            <CardLink href={href({ q: undefined, service: s.slug })} replace scroll={false} padding="sm" className="w-full">
              <span className="flex items-center gap-3">
                <ServiceIconDisc icon={s.icon} className="size-11 rounded-[14px]" />
                <span className="min-w-0">
                  <span className="block font-bold leading-snug">{s.name}</span>
                  <span className="block text-body-sm text-ink-soft">{s.blurb}</span>
                </span>
              </span>
            </CardLink>
          </li>
        ))}
      </ul>
    </div>
  );
}
