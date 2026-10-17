"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { MapPinOff, Search, SearchX, Siren } from "lucide-react";
import { useCatalog } from "@/components/catalog-provider";
import { ServiceSearch, type ServiceSearchValue } from "@/components/service-search";
import { LocationInput } from "@/components/location-input";
import { ProCard } from "@/components/pro-card";
import { ServiceIcon } from "@/components/service-icon";
import {
  getService,
  offers,
  withDistance,
  type Business,
  type BusinessWithDistance,
  type Catalog,
  type Service,
} from "@/lib/data";
import { locationFromText, placeAt, suggestPlaces } from "@/lib/places";
import { closestServices, matchBusinesses, matchServices } from "@/lib/search";
import { prosHref, readLocation, requestHref, type ProsQuery } from "@/lib/urls";
import type { LocationValue } from "@/lib/types";

const sorts = {
  recommended: "Recommended",
  nearest: "Nearest",
  price: "Lowest price",
  newest: "Newest",
} as const;
type Sort = keyof typeof sorts;

// No reviews yet, so: the checks we've confirmed and whether they list
// prices, and once we know where the job is, distance: a business 3 km
// away beats an equal one 15 km away.
function recommendScore({ business, km }: BusinessWithDistance) {
  const checks = Object.values(business.checks).filter(Boolean).length;
  const priced = business.priceFrom ? 0.5 : 0;
  return (1 + checks * 0.25 + priced) / (1 + (km ?? 0) / 10);
}

const compare: Record<Sort, (a: BusinessWithDistance, b: BusinessWithDistance) => number> = {
  recommended: (a, b) => recommendScore(b) - recommendScore(a),
  nearest: (a, b) => (a.km ?? 0) - (b.km ?? 0),
  price: (a, b) => (a.business.priceFrom?.amount ?? Infinity) - (b.business.priceFrom?.amount ?? Infinity),
  newest: (a, b) => b.business.joined.localeCompare(a.business.joined),
};

const FALLBACK_COUNT = 6;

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

  const forWhat = named.length ? (
    <>
      named <strong className="break-words font-semibold text-ink">“{q}”</strong>
    </>
  ) : inView.length === 1 ? (
    <>
      for <strong className="font-semibold text-ink">{inView[0].name}</strong>
    </>
  ) : inView.length === 2 ? (
    <>
      for <strong className="font-semibold text-ink">{inView[0].name}</strong> and{" "}
      <strong className="font-semibold text-ink">{inView[1].name}</strong>
    </>
  ) : null;

  return (
    <div className="mt-6">
      <SearchBar q={q} service={service} location={location} emergency={emergency} sort={current.sort} />

      {unknownPlace && <UnknownPlace label={unknownPlace.label} href={href} />}

      {!q && <ServiceRow services={catalog.services} selected={service?.slug} href={href} />}

      {q && chips.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-sm text-ink-soft">Showing results for</span>
          {chips.map((s) => {
            const active = !service || service.slug === s.slug;
            return (
              <Chip
                key={s.slug}
                href={href({ service: service?.slug === s.slug ? undefined : s.slug })}
                active={active}
                icon={<ServiceIcon icon={s.icon} className="size-4" />}
              >
                {s.name}
              </Chip>
            );
          })}
        </div>
      )}

      {noMatch ? (
        <NoMatch catalog={catalog} query={q} location={location} href={href} />
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <p className="min-w-0 text-sm text-ink-soft" aria-live="polite">
              {rows.length} {fallback ? "closest " : ""}
              {rows.length === 1 ? "pro" : "pros"}
              {forWhat && <> {forWhat}</>}
              {placeName && !fallback && (
                <>
                  {" "}
                  near <strong className="font-semibold text-ink">{placeName}</strong>
                </>
              )}
            </p>
            <Filters
              emergency={emergency}
              emergencyOffered={emergencyOffered}
              sort={sort}
              canSortByDistance={Boolean(point)}
              onChange={(patch) => router.replace(href(patch), { scroll: false })}
            />
          </div>

          {fallback && placeName && (
            <p className="mt-3 flex items-start gap-2 rounded-2xl bg-canvas px-4 py-3 text-sm">
              <MapPinOff className="mt-0.5 size-4 shrink-0 text-ink-soft" />
              <span>
                No one lists {placeName} in their area yet. These are the closest.
              </span>
            </p>
          )}

          <div className="mt-3 grid gap-4">
            {rows.map((r) => (
              <ProCard key={r.business.slug} business={r.business} km={r.km} />
            ))}
          </div>

          {rows.length === 0 && (
            <div className="rounded-3xl border border-dashed border-line p-8 text-center sm:p-10">
              <p className="font-semibold">
                {all.length ? "No pros match those filters yet." : "No pros are listed yet."}
              </p>
              <p className="mx-auto mt-1 max-w-md text-sm text-ink-soft">
                Post your job anyway. It goes to every pro who covers your area, including new ones as they join.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {emergency && (
                  <Link
                    href={href({ emergency: false })}
                    replace
                    scroll={false}
                    className="rounded-full px-6 py-3 text-sm font-semibold ring-1 ring-line hover:bg-canvas"
                  >
                    Show all pros
                  </Link>
                )}
                <Link
                  href={requestHref({
                    service: inView.length === 1 ? inView[0].slug : undefined,
                    q: q || undefined,
                    location,
                    urgency: emergency ? "emergency" : undefined,
                  })}
                  className="rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white hover:bg-ink/85"
                >
                  Post a job
                </Link>
              </div>
            </div>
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
    <div className="flex flex-wrap items-center gap-2">
      {emergencyOffered && (
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-white px-3.5 py-2.5 text-sm font-medium ring-1 ring-line">
          <input
            type="checkbox"
            checked={shown.emergency}
            onChange={(e) => {
              setShown((v) => ({ ...v, emergency: e.target.checked }));
              onChange({ emergency: e.target.checked });
            }}
            className="size-4 accent-red-600"
          />
          <Siren className="size-4 text-red-600" /> Emergency call-outs
        </label>
      )}
      <select
        aria-label="Sort by"
        value={shown.sort}
        onChange={(e) => {
          const next = e.target.value as Sort;
          setShown((v) => ({ ...v, sort: next }));
          onChange({ sort: next === "recommended" ? undefined : next });
        }}
        className="rounded-xl bg-white px-3.5 py-2.5 text-sm font-medium ring-1 ring-line"
      >
        {Object.entries(sorts)
          .filter(([value]) => value !== "nearest" || canSortByDistance)
          .map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
      </select>
    </div>
  );
}

const field =
  "border-transparent bg-transparent py-3.5 font-medium hover:bg-canvas focus:border-brand-500 focus:bg-white";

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
    <div
      role="search"
      className="flex flex-col gap-1 rounded-2xl bg-white p-2 shadow-xl shadow-ink/5 ring-1 ring-line sm:flex-row sm:items-start"
    >
      <ServiceSearch
        id="pros-what"
        value={what}
        onChange={setWhat}
        onSubmit={go}
        submitOnPick
        className="min-w-0 sm:flex-[1.2]"
        inputClassName={field}
      />
      <span className="mx-3 h-px bg-line sm:mx-0 sm:my-2.5 sm:h-9 sm:w-px" aria-hidden />
      <LocationInput
        id="pros-where"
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

function Chip({
  href,
  active,
  icon,
  children,
}: {
  href: string;
  active: boolean;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      replace
      scroll={false}
      aria-current={active ? "true" : undefined}
      data-active={active || undefined}
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-medium ring-1 transition ${
        active ? "bg-brand-50 text-brand-700 ring-brand-200" : "bg-white text-ink ring-line hover:ring-ink/30"
      }`}
    >
      {icon}
      {children}
    </Link>
  );
}

// Every service, for browsing without a search: one swipeable row on a
// phone, wrapped onto several lines on bigger screens.
function ServiceRow({
  services,
  selected,
  href,
}: {
  services: Service[];
  selected?: string;
  href: (patch: ProsQuery) => string;
}) {
  const scroller = useRef<HTMLDivElement>(null);

  // Bring the selected chip into view on narrow screens.
  useEffect(() => {
    const row = scroller.current;
    const chip = row?.querySelector<HTMLElement>("[data-active]");
    if (!row || !chip || !selected) return;
    row.scrollLeft = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
  }, [selected]);

  return (
    <nav aria-label="Services" className="-mx-4 mt-5 sm:mx-0">
      <div ref={scroller} className="relative overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:overflow-visible sm:px-0">
        <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
          <li>
            <Chip href={href({ service: undefined })} active={!selected}>
              All services
            </Chip>
          </li>
          {services.map((s) => (
            <li key={s.slug}>
              <Chip
                href={href({ service: selected === s.slug ? undefined : s.slug })}
                active={selected === s.slug}
                icon={<ServiceIcon icon={s.icon} className="size-4" />}
              >
                {s.name}
              </Chip>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

function UnknownPlace({ label, href }: { label: string; href: (patch: ProsQuery) => string }) {
  const suggestions = suggestPlaces(label, 3);
  return (
    <div className="mt-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <p className="flex items-start gap-2">
        <MapPinOff className="mt-0.5 size-4 shrink-0" />
        <span className="min-w-0 [overflow-wrap:anywhere]">
          We couldn&apos;t find “{label}”, so these pros aren&apos;t filtered by distance.
          {suggestions.length > 0 && " Did you mean:"}
        </span>
      </p>
      {suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2 pl-6">
          {suggestions.map((p) => (
            <Link
              key={p.name}
              href={href({ location: { label: p.name, lat: p.lat, lng: p.lng } })}
              replace
              scroll={false}
              className="rounded-full bg-white px-3 py-1 font-medium ring-1 ring-amber-200 hover:ring-amber-400"
            >
              {p.name}
            </Link>
          ))}
        </div>
      )}
    </div>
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
  return (
    <div className="mt-8 rounded-3xl border border-dashed border-line p-6 text-center sm:p-10">
      <SearchX className="mx-auto size-8 text-ink-soft" />
      <h2 className="mt-3 text-lg font-semibold [overflow-wrap:anywhere]">We couldn&apos;t find “{query}”</h2>
      <p className="mt-1 text-sm text-ink-soft">
        {closest.close ? "These are the closest services on LekkerFix." : "These are the services people ask for most."}
      </p>
      <ul className="mt-5 grid gap-2 text-left sm:grid-cols-2 lg:grid-cols-3">
        {closest.list.map((s) => (
          <li key={s.slug}>
            <Link
              href={href({ q: undefined, service: s.slug })}
              replace
              scroll={false}
              className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-line transition hover:ring-brand-500"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-canvas text-ink-soft">
                <ServiceIcon icon={s.icon} className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block font-medium">{s.name}</span>
                <span className="block truncate text-xs text-ink-soft">{s.blurb}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-sm text-ink-soft">
        Not in the list? Post it anyway and local pros who take on odd jobs will reply.
      </p>
      <Link
        href={requestHref({ q: query, location })}
        className="mt-3 inline-block rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white hover:bg-ink/85"
      >
        Post a job anyway
      </Link>
    </div>
  );
}
