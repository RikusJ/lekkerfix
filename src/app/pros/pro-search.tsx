"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, List, Map as MapIcon, MapPinOff, SearchX, Siren, SlidersHorizontal, Users } from "lucide-react";
import { useCatalog } from "@/components/catalog-provider";
import { ProCard } from "@/components/pro-card";
import { ServiceIcon, ServiceIconDisc } from "@/components/service-icon";
import { ButtonLink, CardLink, Chip, ChipLink, EmptyState, Notice, chipClass } from "@/components/ui";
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
import { dayParts, isoDay, nextDays } from "@/lib/jobs";
import { placeAt, suggestPlaces } from "@/lib/places";
import { closestServices, matchBusinesses, matchServices, popularServices } from "@/lib/search";
import { proHref, prosHref, readDay, readLocation, readWhen, type ProsQuery } from "@/lib/urls";
import type { LocationValue } from "@/lib/types";
import { ResultsMap, type MapPin } from "./results-map";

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
  // Like Fresha: the map beside the list on wide screens unless hidden
  // (?view=list), and on phones a Map button that opens it full screen.
  const listOnly = params.get("view") === "list";
  const [phoneMap, setPhoneMap] = useState(false);
  const [active, setActive] = useState<string>();
  const [hovered, setHovered] = useState<string>();

  const q = params.get("q")?.trim() ?? "";
  // "trade" is the older name for "service", still in old links and bookmarks.
  const service = getService(catalog, params.get("service") ?? params.get("trade"));
  const location = readLocation(params);
  const point = coords(location);
  const when = readWhen(params);
  const emergency = when === "emergency";
  const day = readDay(params);
  const sortParam = params.get("sort") ?? "";
  const sort: Sort =
    Object.hasOwn(sorts, sortParam) && (sortParam !== "nearest" || point) ? (sortParam as Sort) : "recommended";

  const current: ProsQuery = {
    q,
    service: service?.slug,
    location,
    emergency,
    when: when === "emergency" ? undefined : when,
    day,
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

  const pins: MapPin[] = rows.map((r) => ({ ...r, href: proHref(r.business.slug, { location, when, day }) }));
  const showMap = !listOnly && !noMatch && n > 0;
  const toggle = new URLSearchParams(params);
  if (listOnly) toggle.delete("view");
  else toggle.set("view", "list");
  const toggleHref = `/pros${toggle.size ? `?${toggle}` : ""}`;
  const center = point ? { ...point, name: placeName } : undefined;

  return (
    <div className={showMap ? "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-8" : "mx-auto max-w-[1120px]"}>
    <div className="min-w-0">
      {unknownPlace && <UnknownPlace label={unknownPlace.label} href={href} />}

      {!q && <ServiceChips catalog={catalog} selected={service} href={href} />}

      {q && chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="font-bold" id="results-for">
            Results for
          </p>
          <ul className="flex flex-wrap gap-2" aria-labelledby="results-for">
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
        <NoMatch catalog={catalog} query={q} href={href} />
      ) : (
        <>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <h2 className={`min-w-0 font-semibold text-ink-soft ${n > 0 ? "" : "sr-only"}`} aria-live="polite">
              {n > 0 && (
                <>
                  {heading}
                  {placeName && !fallback && <> near {placeName}</>}
                </>
              )}
            </h2>
            <div className="flex items-start gap-2">
            <Filters
              emergency={emergency}
              emergencyOffered={emergencyOffered}
              sort={sort}
              canSortByDistance={Boolean(point)}
              onChange={(patch) => router.replace(href(patch), { scroll: false })}
            />
            {n > 0 && (
              <Link
                href={toggleHref}
                replace
                scroll={false}
                className={`${chipClass(false)} max-lg:hidden`}
                data-testid="map-toggle"
              >
                <MapIcon aria-hidden />
                {listOnly ? "Show map" : "Hide map"}
              </Link>
            )}
            </div>
          </div>

          <DayTabs day={day} when={when} href={href} />

          {fallback && placeName && (
            <Notice tone="sand" icon={<MapPinOff />} className="mt-5">
              No one lists {placeName} in their area yet. These are the closest.
            </Notice>
          )}

          {n > 0 ? (
            <div className={`mt-6 grid gap-x-6 gap-y-9 sm:grid-cols-2 ${showMap ? "" : "lg:grid-cols-3"}`}>
              {pins.map((r) => (
                <div
                  key={r.business.slug}
                  onMouseEnter={() => setHovered(r.business.slug)}
                  onMouseLeave={() => setHovered(undefined)}
                >
                  <ProCard business={r.business} km={r.km} service={inView[0]?.slug} href={r.href} />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Users />}
              title={emptyTitle}
              className="mt-6"
              actions={
                emergency ? (
                  <ButtonLink href={href({ emergency: false })} replace scroll={false} variant="secondary" size="lg">
                    Show all pros
                  </ButtonLink>
                ) : location ? (
                  <ButtonLink href={href({ location: undefined })} replace scroll={false} variant="secondary" size="lg" data-testid="pros-empty-anywhere">
                    Search all areas
                  </ButtonLink>
                ) : undefined
              }
            >
              New businesses join every week. Try another service or a nearby suburb, or check back soon.
            </EmptyState>
          )}
        </>
      )}
    </div>

    {showMap && (
      <>
        <div className="sticky top-24 max-lg:hidden">
          <ResultsMap pins={pins} active={active} hovered={hovered} onPick={setActive} center={center} className="h-[calc(100dvh-8rem)]" />
        </div>
        {/* Phones and tablets: a Map button, and the map full screen. */}
        <button
          type="button"
          onClick={() => setPhoneMap(true)}
          className="fixed bottom-5 left-1/2 z-20 flex min-h-12 -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-5 font-bold text-white shadow-panel lg:hidden"
          data-testid="phone-map-open"
        >
          <MapIcon className="size-5" aria-hidden /> Map
        </button>
        {phoneMap && (
          <div className="fixed inset-0 z-40 bg-white lg:hidden" role="dialog" aria-label="Map">
            <ResultsMap pins={pins} active={active} onPick={setActive} center={center} raiseCard className="size-full rounded-none" />
            <button
              type="button"
              onClick={() => setPhoneMap(false)}
              className="absolute bottom-5 left-1/2 z-20 flex min-h-12 -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-5 font-bold text-white shadow-panel"
            >
              <List className="size-5" aria-hidden /> List
            </button>
          </div>
        )}
      </>
    )}
    </div>
  );
}

const noSubscribe = () => () => {};

// Fresha's row of days: Any day, Today, Tomorrow and the two weeks after.
// Businesses have no calendars, so a day doesn't filter: booking starts on
// it, and the business confirms the time.
function DayTabs({ day, when, href }: { day?: string; when: ProsQuery["when"]; href: (patch: ProsQuery) => string }) {
  // Today's date, read in the browser only.
  const today = useSyncExternalStore(noSubscribe, () => isoDay(new Date()), () => "");
  const days = today ? nextDays(new Date(), 14) : [];
  const picked = day ?? (when === "today" ? today : "");
  const tab = (key: string, label: string, target: string | undefined) => {
    const on = picked === (target ?? "");
    return (
      <li key={key} className="shrink-0">
        <Link
          href={href({ day: target, when: undefined })}
          replace
          scroll={false}
          aria-current={on ? "true" : undefined}
          className={`inline-flex min-h-12 items-center whitespace-nowrap px-1 text-body-sm transition ${
            on ? "font-bold text-ink shadow-[inset_0_-3px_0_var(--color-ink)]" : "text-ink-soft hover:text-ink"
          }`}
          data-testid={`day-tab-${key}`}
        >
          {label}
        </Link>
      </li>
    );
  };
  return (
    <nav aria-label="Day" className="-mx-4 mt-3 border-b border-line px-4 sm:mx-0 sm:px-0">
      <ul className="flex gap-5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tab("any", "Any day", undefined)}
        {days.map((d, i) => {
          const { weekday, day: date } = dayParts(d);
          return tab(String(i), i === 0 ? "Today" : i === 1 ? "Tomorrow" : `${weekday} ${date}`, d);
        })}
      </ul>
    </nav>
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
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState({ emergency, sort });
  const [synced, setSynced] = useState({ emergency, sort });
  if (synced.emergency !== emergency || synced.sort !== sort) {
    setSynced({ emergency, sort });
    setShown({ emergency, sort });
  }

  const active = (shown.emergency ? 1 : 0) + (shown.sort !== "recommended" ? 1 : 0);
  return (
    <div className="flex flex-col items-end">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="pros-filters"
        onClick={() => setOpen((o) => !o)}
        className={chipClass(open)}
        data-testid="filters-toggle"
      >
        <SlidersHorizontal aria-hidden />
        Filters{active > 0 && ` (${active})`}
      </button>
      <div id="pros-filters" hidden={!open} className="mt-3 flex max-w-[40rem] flex-wrap items-center justify-end gap-3">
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
      <div role="radiogroup" aria-label="Sort by" className="flex flex-wrap gap-2">
        {Object.entries(sorts)
          .filter(([value]) => (value !== "nearest" || canSortByDistance) && value !== "newest")
          .map(([value, label]) => (
            <Chip
              key={value}
              role="radio"
              selected={shown.sort === value}
              onClick={() => {
                const next = value as Sort;
                setShown((v) => ({ ...v, sort: next }));
                onChange({ sort: next === "recommended" ? undefined : next });
              }}
              data-testid={`sort-${value}`}
            >
              {label}
            </Chip>
          ))}
      </div>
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
    <nav aria-label="Services">
      {/* One row to swipe, like Fresha's. */}
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden [&>li]:shrink-0">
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
  href,
}: {
  catalog: Catalog;
  query: string;
  href: (patch: ProsQuery) => string;
}) {
  const closest = closestServices(catalog, query, 6);
  const title: ReactNode = <span className="[overflow-wrap:anywhere]">We couldn&apos;t find “{query}”</span>;
  return (
    <div className="mt-8">
      <EmptyState
        icon={<SearchX />}
        title={title}
      >
        Try other words, or choose one of these services to see the businesses that do it.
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
