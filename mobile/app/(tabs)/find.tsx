// "Find a pro", like the website's /pros and Fresha's results: the search
// folded into one pill at the top (tap to change it), services in a row to
// swipe, the count with Filters, day tabs, then big photo cards. The search
// lives in the screen's params (q, service, loc, lat, lng, emergency, when,
// day, sort), so links from other screens open a search the same way. When
// nothing matches it says so, and suggests the closest services.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Pressable, ScrollView, View, type ScrollViewInstance } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { MapPinOff, Search, SearchX, ShieldCheck, Siren, SlidersHorizontal, Users } from "lucide-react-native";
import { site } from "@shared/config";
import { getService, offers, withDistance, type BusinessWithDistance } from "@shared/data";
import { dayParts, isoDay, nextDays } from "@shared/jobs";
import { placeAt, suggestPlaces } from "@shared/places";
import { closestServices, matchBusinesses, matchServices } from "@shared/search";
import type { Business, Catalog, LocationValue, Service } from "@shared/types";
import { ProRow } from "@/components/customer/pro-card";
import { NotSetUpNotice, useCatalogGate, usePullToRefresh } from "@/components/customer/parts";
import { SearchBar, locationToSend } from "@/components/customer/search-bar";
import {
  Button,
  Card,
  Chip,
  Chips,
  EmptyState,
  Notice,
  Screen,
  ServiceDisc,
  ServiceIcon,
  Text,
  focusOutline,
  useFocusRing,
  type ServiceSearchValue,
} from "@/components/ui";
import { useCatalog, useCatalogState } from "@/lib/catalog";
import {
  findHref,
  param,
  proHref,
  readDay,
  readLocation,
  readWhen,
  requestHref,
  searchParams,
  whenOptions,
  type ProsQuery,
  type When,
} from "@/lib/routes";
import { colors, radii, shadows } from "@/lib/theme";

const sorts = {
  recommended: "Recommended",
  nearest: "Nearest",
  rating: "Top rated",
  price: "Lowest price",
  newest: "Newest", // still read from older links, no longer offered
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
  rating: (a, b) =>
    (b.business.rating?.average ?? 0) - (a.business.rating?.average ?? 0) || (b.business.rating?.count ?? 0) - (a.business.rating?.count ?? 0),
  price: (a, b) => (a.business.priceFrom?.amount ?? Infinity) - (b.business.priceFrom?.amount ?? Infinity),
  newest: (a, b) => b.business.joined.localeCompare(a.business.joined),
};

const FALLBACK_COUNT = 6;
// Every param a search can have, including older names from website links.
const SEARCH_KEYS = ["q", "service", "trade", "loc", "area", "lat", "lng", "emergency", "when", "day", "sort"];
// Day tabs after "Any day".
const DAY_TABS = 14;

function coords(location?: LocationValue) {
  return location?.lat !== undefined && location.lng !== undefined ? { lat: location.lat, lng: location.lng } : undefined;
}

// Replaces the search in this screen's params (no new screen).
function showSearch(query: ProsQuery, catalog: Catalog) {
  const qs = new URLSearchParams(findHref(query, catalog).split("?")[1] ?? "");
  const next: Record<string, string | undefined> = {};
  for (const key of SEARCH_KEYS) next[key] = qs.get(key) ?? undefined;
  router.setParams(next);
}

export default function FindScreen() {
  const catalog = useCatalog();
  const { refresh } = useCatalogState();
  const pull = usePullToRefresh(refresh);
  const gate = useCatalogGate();
  const params = useLocalSearchParams();
  const scroller = useRef<ScrollViewInstance>(null);

  const q = param(params.q).trim();
  // "trade" is the older name for "service", still in old links and bookmarks.
  const service = getService(catalog, param(params.service) || param(params.trade));
  const location = readLocation(searchParams(params));
  const point = coords(location);
  const when = readWhen(searchParams(params));
  const day = readDay(searchParams(params));
  const emergency = when === "emergency";
  const sortParam = param(params.sort);
  const sort: Sort = Object.hasOwn(sorts, sortParam) && (sortParam !== "nearest" || point) ? (sortParam as Sort) : "recommended";

  const current: ProsQuery = {
    q,
    service: service?.slug,
    location,
    emergency,
    when: emergency ? undefined : when,
    day,
    sort: sort === "recommended" ? undefined : sort,
  };
  const apply = (patch: ProsQuery) => showSearch({ ...current, ...patch }, catalog);

  // Back to the top when the search changes.
  const searchKey = JSON.stringify([q, service?.slug, location?.label]);
  useEffect(() => {
    scroller.current?.scrollTo({ y: 0, animated: false });
  }, [searchKey]);

  // Which services the results are for, best match first.
  const matches = q ? matchServices(catalog, q).map((m) => m.service) : [];
  const chips = service && !matches.some((s) => s.slug === service.slug) ? [service, ...matches] : matches;
  const inView: Service[] = service ? [service] : matches;
  // Nothing matches a service: maybe it's a business's name ("Thabo").
  const named: Business[] = q && !inView.length ? matchBusinesses(catalog, q).map((m) => m.business) : [];
  const noMatch = Boolean(q) && !inView.length && !named.length;

  const all = catalog.businesses;
  const list = named.length ? named : inView.length ? all.filter((b) => inView.some((s) => offers(b, s.slug))) : noMatch ? [] : all;
  const emergencyOffered = inView.length ? inView.some((s) => s.emergency) : !named.length;
  const filtered = emergency && emergencyOffered ? list.filter((p) => p.emergency) : list;

  // With a location, only pros who travel there. If nobody does, the
  // closest few instead. Pros found by name are always shown.
  const measured = withDistance(filtered, point);
  const covering = named.length ? measured : measured.filter((r) => r.covers);
  const fallback = Boolean(point) && !covering.length && measured.length > 0;
  const rows = fallback ? [...measured].sort(compare.nearest).slice(0, FALLBACK_COUNT) : covering;
  // Pros for the best-matching service first, then the chosen order within
  // each service.
  const relevance = (r: BusinessWithDistance) => {
    const i = inView.findIndex((s) => offers(r.business, s.slug));
    return i < 0 ? inView.length : i;
  };
  const order = fallback && sort === "recommended" ? compare.nearest : compare[sort];
  if (!named.length) rows.sort((a, b) => relevance(a) - relevance(b) || order(a, b));

  const placeName = location && point ? placeAt(location.label, point).name : undefined;
  const unknownPlace = location && !point ? location : undefined;

  const forWhat = named.length
    ? ` named “${q}”`
    : inView.length === 1
      ? ` for ${inView[0].name}`
      : inView.length === 2
        ? ` for ${inView[0].name} and ${inView[1].name}`
        : "";
  const countLine = `${rows.length} ${fallback ? "closest " : ""}${rows.length === 1 ? "business" : "businesses"}${forWhat}${placeName && !fallback ? ` near ${placeName}` : ""}`;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const activeFilters = (emergency ? 1 : 0) + (sort !== "recommended" ? 1 : 0);
  const canFilter = emergencyOffered || rows.length > 1;

  return (
    <Screen scrollRef={scroller} gap={20} {...pull} testID="find">
      {gate ?? (
        <>
          {!catalog.configured ? <NotSetUpNotice /> : null}
          <FindSearchBar q={q} service={service} location={location} emergency={emergency} when={current.when} day={day} sort={current.sort} />

          {unknownPlace ? <UnknownPlace label={unknownPlace.label} onPick={(location) => apply({ location })} /> : null}

          {!q ? (
            <ServiceRow services={catalog.services} selected={service?.slug} onPick={(slug) => apply({ service: slug })} />
          ) : chips.length > 0 ? (
            <View style={{ gap: 8 }}>
              <Text weight="bold">Showing results for</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {chips.map((s) => {
                  const on = !service || service.slug === s.slug;
                  return (
                    <Chip
                      key={s.slug}
                      selected={on}
                      multiple
                      onPress={() => apply({ service: service?.slug === s.slug ? undefined : s.slug })}
                      icon={on ? undefined : <ServiceIcon icon={s.icon} size={20} color={colors.inkSoft} />}
                    >
                      {s.name}
                    </Chip>
                  );
                })}
              </View>
            </View>
          ) : null}

          {noMatch ? (
            <NoMatch catalog={catalog} query={q} onPick={(slug) => apply({ q: undefined, service: slug })} />
          ) : (
            <>
              <View style={{ gap: 16 }}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                  <Text size="lg" weight="bold" accessibilityLiveRegion="polite" testID="find-count" style={{ flexShrink: 1 }}>
                    {countLine}
                  </Text>
                  {canFilter ? (
                    <View testID="filters-toggle">
                      <Chip
                        selected={filtersOpen || activeFilters > 0}
                        multiple
                        onPress={() => setFiltersOpen((o) => !o)}
                        icon={<SlidersHorizontal size={20} color={colors.ink} />}
                      >
                        {activeFilters ? `Filters (${activeFilters})` : "Filters"}
                      </Chip>
                    </View>
                  ) : null}
                </View>
                {filtersOpen ? (
                  <Card tone="sand" testID="filters-panel">
                    <Filters
                      emergency={emergency}
                      emergencyOffered={emergencyOffered}
                      sort={sort}
                      canSortByDistance={Boolean(point)}
                      showSort={rows.length > 1}
                      onChange={apply}
                    />
                  </Card>
                ) : null}
                {!emergency ? <DayTabs day={day} when={when} onPick={(next) => apply({ day: next, when: undefined })} /> : null}
              </View>

              {fallback && placeName ? (
                <Notice tone="info" icon={MapPinOff}>{`No one lists ${placeName} in their area yet. These are the closest.`}</Notice>
              ) : null}

              {rows.length > 0 ? (
                <View style={{ borderTopWidth: 1, borderTopColor: colors.line }}>
                  {rows.map((r) => (
                    <ProRow
                      key={r.business.slug}
                      business={r.business}
                      km={r.km}
                      service={inView[0]?.slug}
                      href={proHref(r.business.slug, { location, when, day })}
                    />
                  ))}
                </View>
              ) : (
                <EmptyState
                  icon={Users}
                  title={all.length ? "No pros match that yet" : "No pros are listed yet"}
                  message="New businesses join every week. Try another service or a nearby suburb, or check back soon."
                  testID="find-empty"
                  action={
                    emergency ? (
                      <Button variant="secondary" onPress={() => apply({ emergency: false })} testID="find-show-all">
                        Show all pros
                      </Button>
                    ) : location ? (
                      <Button variant="secondary" onPress={() => apply({ location: undefined })} testID="find-anywhere">
                        Search all areas
                      </Button>
                    ) : undefined
                  }
                />
              )}
            </>
          )}
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
            <View style={{ paddingTop: 3 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <ShieldCheck size={20} color={colors.success} />
            </View>
            <Text color="inkSoft" style={{ flex: 1 }}>
              {`Every business in ${site.city} is checked by our team before it's listed.`}
            </Text>
          </View>
        </>
      )}
    </Screen>
  );
}

// Today's date. It only changes at midnight, which a search screen can
// ignore, so nothing to subscribe to.
const noSubscribe = () => () => {};

// Any day, Today, Tomorrow and the next two weeks, like Fresha's day row.
// The day doesn't filter (businesses keep no calendar here): it goes along
// to the business's page and starts the booking on it.
function DayTabs({ day, when, onPick }: { day?: string; when: When; onPick: (day: string | undefined) => void }) {
  const today = useSyncExternalStore(noSubscribe, () => isoDay(new Date()));
  const days = nextDays(new Date(`${today}T12:00:00`), DAY_TABS);
  const picked = day ?? (when === "today" ? today : "");
  const tab = (key: string, label: string, target: string | undefined) => {
    const on = picked === (target ?? "");
    return (
      <Pressable
        key={key}
        onPress={() => onPick(target)}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        testID={`day-tab-${key}`}
        style={{ minHeight: 48, justifyContent: "center", borderBottomWidth: 3, borderBottomColor: on ? colors.ink : colors.transparent }}
      >
        <Text weight={on ? "bold" : "normal"} color={on ? "ink" : "inkSoft"}>
          {label}
        </Text>
      </Pressable>
    );
  };
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      accessibilityLabel="Day"
      style={{ marginHorizontal: -16, borderBottomWidth: 1, borderBottomColor: colors.line }}
      contentContainerStyle={{ paddingHorizontal: 16, gap: 20 }}
    >
      {tab("any", "Any day", undefined)}
      {days.map((d, i) => {
        const { weekday, day: date } = dayParts(d);
        return tab(String(i), i === 0 ? "Today" : i === 1 ? "Tomorrow" : `${weekday} ${date}`, d);
      })}
    </ScrollView>
  );
}

function initialWhat(q: string, service?: Service): ServiceSearchValue {
  if (!service) return { q };
  return { q: q || service.name, service: service.slug };
}

// What and where, filled in from the params. Searching updates the params,
// which updates the results.
function FindSearchBar({
  q,
  service,
  location,
  emergency,
  when,
  day,
  sort,
}: {
  q: string;
  service?: Service;
  location?: LocationValue;
  emergency: boolean;
  when?: When;
  day?: string;
  sort?: string;
}) {
  const catalog = useCatalog();
  const { focused, focusProps } = useFocusRing();
  // Folded into one line once there's a search, open on a first visit.
  const [open, setOpen] = useState(!q && !service && !location);
  const [what, setWhat] = useState(() => initialWhat(q, service));
  const [where, setWhere] = useState<LocationValue>(() => location ?? { label: "" });

  // Follow the params when they change from outside the bar (a chip, a
  // link from another screen).
  const paramsKey = JSON.stringify([q, service?.slug, location]);
  const [synced, setSynced] = useState(paramsKey);
  if (synced !== paramsKey) {
    setSynced(paramsKey);
    setWhat(initialWhat(q, service));
    setWhere(location ?? { label: "" });
    setOpen(!q && !service && !location);
  }

  function go(value: ServiceSearchValue = what) {
    const next = locationToSend(where);
    if (value.listing) {
      router.push(requestHref({ service: value.service, listing: value.listing, pro: value.pro, location: next, urgency: emergency ? "emergency" : when || undefined }));
      return;
    }
    if (value.pro) {
      router.push(proHref(value.pro, { location: next, when: emergency ? "emergency" : when, day }));
      return;
    }
    showSearch(
      {
        q: value.q,
        service: getService(catalog, value.service)?.slug,
        location: next,
        emergency,
        when,
        day,
        sort: sort === "nearest" && !coords(next) ? undefined : sort,
      },
      catalog,
    );
    setOpen(false);
  }

  if (open) {
    return <SearchBar what={what} where={where} onWhatChange={setWhat} onWhereChange={setWhere} onSearch={go} submitOnPick testID="find-search" />;
  }

  const whenLabel = emergency ? "Emergency" : (whenOptions.find((o) => o.value === (when ?? ""))?.label ?? "Any time");
  return (
    <Pressable
      onPress={() => setOpen(true)}
      {...focusProps}
      accessibilityRole="button"
      accessibilityLabel={`Search: ${service?.name ?? (q || "All services")}, ${location?.label || "anywhere"}, ${whenLabel}`}
      accessibilityHint="Opens the search to change it"
      testID="find-search-open"
      style={({ pressed }) => [
        {
          minHeight: 56,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingHorizontal: 16,
          borderRadius: radii.input,
          borderWidth: 2,
          borderColor: pressed ? colors.ink : colors.lineStrong,
          backgroundColor: pressed ? colors.sand : colors.white,
          ...shadows.card,
        },
        focusOutline(focused),
      ]}
    >
      <Search size={22} color={colors.ink} strokeWidth={2.5} />
      <Text numberOfLines={1} style={{ flex: 1 }}>
        <Text weight="bold">{service?.name ?? (q || "All services")}</Text>
        <Text color="inkSoft">{` · ${location?.label || "Anywhere"} · ${whenLabel}`}</Text>
      </Text>
    </Pressable>
  );
}

// The emergency filter and the order, as chips with the one selected look.
// They show the new value straight away, while the params (which drive the
// results) catch up.
function Filters({
  emergency,
  emergencyOffered,
  sort,
  canSortByDistance,
  showSort,
  onChange,
}: {
  emergency: boolean;
  emergencyOffered: boolean;
  sort: Sort;
  canSortByDistance: boolean;
  // Sorting only helps with two results or more.
  showSort: boolean;
  onChange: (patch: ProsQuery) => void;
}) {
  const options = (Object.keys(sorts) as Sort[]).filter((value) => (value !== "nearest" || canSortByDistance) && value !== "newest");
  if (!emergencyOffered && !showSort) return null;
  return (
    <View style={{ gap: 16 }}>
      {emergencyOffered ? (
        <View style={{ gap: 8 }}>
          <Text weight="bold">Show</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            <Chip selected={emergency} multiple onPress={() => onChange({ emergency: !emergency })} icon={emergency ? undefined : <Siren size={20} color={colors.danger} />}>
              Only emergency call-outs
            </Chip>
          </View>
        </View>
      ) : null}
      {showSort ? (
        <Chips
          label="Sort by"
          options={options.map((value) => ({ value, label: sorts[value] }))}
          value={sort}
          onChange={(value) => value && onChange({ sort: value === "recommended" ? undefined : value })}
          required
        />
      ) : null}
    </View>
  );
}

// Every service, for browsing without a search, in one row to swipe.
function ServiceRow({ services, selected, onPick }: { services: Service[]; selected?: string; onPick: (slug: string | undefined) => void }) {
  const scroller = useRef<ScrollViewInstance>(null);
  const positions = useRef(new Map<string, { x: number; width: number }>());
  const [width, setWidth] = useState(0);

  // Bring the selected service into view.
  function reveal() {
    const at = selected ? positions.current.get(selected) : undefined;
    if (!at || !width) return;
    scroller.current?.scrollTo({ x: Math.max(0, at.x - (width - at.width) / 2), animated: false });
  }
  useEffect(reveal, [selected, width]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View>
      <ScrollView
        ref={scroller}
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityLabel="Services"
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{ marginHorizontal: -16 }}
        // Room for the focus ring above and below.
        contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 6, gap: 8 }}
      >
        <Chip selected={!selected} onPress={() => onPick(undefined)}>
          All services
        </Chip>
        {services.map((s) => (
          <View
            key={s.slug}
            onLayout={(e) => {
              positions.current.set(s.slug, { x: e.nativeEvent.layout.x, width: e.nativeEvent.layout.width });
              if (s.slug === selected) reveal();
            }}
          >
            <Chip
              selected={selected === s.slug}
              onPress={() => onPick(selected === s.slug ? undefined : s.slug)}
              icon={selected === s.slug ? undefined : <ServiceIcon icon={s.icon} size={20} color={colors.inkSoft} />}
            >
              {s.name}
            </Chip>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

function UnknownPlace({ label, onPick }: { label: string; onPick: (location: LocationValue) => void }) {
  const suggestions = suggestPlaces(label, 3);
  return (
    <Notice tone="warning" icon={MapPinOff}>
      <Text>
        We couldn&apos;t find “{label}”, so these pros aren&apos;t filtered by distance.
        {suggestions.length > 0 ? " Did you mean:" : ""}
      </Text>
      {suggestions.length > 0 ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
          {suggestions.map((p) => (
            <Button key={p.name} size="sm" variant="secondary" onPress={() => onPick({ label: p.name, lat: p.lat, lng: p.lng })}>
              {p.name}
            </Button>
          ))}
        </View>
      ) : null}
    </Notice>
  );
}

function NoMatch({
  catalog,
  query,
  onPick,
}: {
  catalog: Catalog;
  query: string;
  onPick: (slug: string) => void;
}) {
  const closest = closestServices(catalog, query, 6);
  return (
    <View style={{ gap: 12 }} testID="find-no-match">
      <EmptyState
        icon={SearchX}
        title={`We couldn't find “${query}”`}
        message={
          closest.close
            ? "Try other words, or tap one of the closest services on LekkerFix to see its pros."
            : "Try other words, or tap one of the services people ask for most to see its pros."
        }
      />
      {closest.list.map((s) => (
        <Card key={s.slug} onPress={() => onPick(s.slug)} accessibilityLabel={`${s.name}. ${s.blurb}`} testID={`find-closest-${s.slug}`}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <ServiceDisc icon={s.icon} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text size="lg" weight="bold">
                {s.name}
              </Text>
              <Text color="inkSoft">{s.blurb}</Text>
            </View>
          </View>
        </Card>
      ))}
    </View>
  );
}
