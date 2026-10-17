// "Find a pro", like the website's /pros: search by what and where,
// browse by service, filter emergency call-outs and sort. The search lives
// in the screen's params (q, service, loc, lat, lng, emergency, sort), so
// links from other screens open a search the same way.
import { useEffect, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { MapPinOff, SearchX, Siren } from "lucide-react-native";
import { site } from "@shared/config";
import { getService, offers, withDistance, type BusinessWithDistance } from "@shared/data";
import { placeAt, suggestPlaces } from "@shared/places";
import { closestServices, matchBusinesses, matchServices } from "@shared/search";
import type { Business, Catalog, LocationValue, Service } from "@shared/types";
import { ProCard } from "@/components/customer/pro-card";
import { InfoBox, NotSetUpNotice, useCatalogGate, usePullToRefresh } from "@/components/customer/parts";
import { SearchBar, locationToSend } from "@/components/customer/search-bar";
import { Button, Card, Chip, Chips, Notice, Screen, ServiceIcon, Text, Title, type ServiceSearchValue } from "@/components/ui";
import { useCatalog, useCatalogState } from "@/lib/catalog";
import { findHref, param, proHref, readLocation, requestHref, searchParams, type ProsQuery } from "@/lib/routes";
import { colors, radii } from "@/lib/theme";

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
// Every param a search can have, including older names from website links.
const SEARCH_KEYS = ["q", "service", "trade", "loc", "area", "lat", "lng", "emergency", "sort"];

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
  const scroller = useRef<ScrollView>(null);

  const q = param(params.q).trim();
  // "trade" is the older name for "service", still in old links and bookmarks.
  const service = getService(catalog, param(params.service) || param(params.trade));
  const location = readLocation(searchParams(params));
  const point = coords(location);
  const emergency = param(params.emergency) === "1";
  const sortParam = param(params.sort);
  const sort: Sort = Object.hasOwn(sorts, sortParam) && (sortParam !== "nearest" || point) ? (sortParam as Sort) : "recommended";

  const current: ProsQuery = { q, service: service?.slug, location, emergency, sort: sort === "recommended" ? undefined : sort };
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
  const countLine = `${rows.length} ${fallback ? "closest " : ""}${rows.length === 1 ? "pro" : "pros"}${forWhat}${placeName && !fallback ? ` near ${placeName}` : ""}`;

  return (
    <Screen scrollRef={scroller} {...pull} testID="find">
      <Title subtitle="Every business is checked by our team before it's listed.">{`Find a pro in ${site.city}`}</Title>
      {gate ?? (
        <>
          {!catalog.configured ? <NotSetUpNotice /> : null}
          <FindSearchBar q={q} service={service} location={location} emergency={emergency} sort={current.sort} />

          {unknownPlace ? <UnknownPlace label={unknownPlace.label} onPick={(location) => apply({ location })} /> : null}

          {!q ? (
            <ServiceRow services={catalog.services} selected={service?.slug} onPick={(slug) => apply({ service: slug })} />
          ) : chips.length > 0 ? (
            <View style={{ gap: 8 }}>
              <Text size="sm" color="inkSoft">
                Showing results for
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {chips.map((s) => (
                  <Chip
                    key={s.slug}
                    selected={!service || service.slug === s.slug}
                    multiple
                    onPress={() => apply({ service: service?.slug === s.slug ? undefined : s.slug })}
                    icon={<ServiceIcon icon={s.icon} size={16} color={!service || service.slug === s.slug ? colors.white : colors.inkSoft} />}
                  >
                    {s.name}
                  </Chip>
                ))}
              </View>
            </View>
          ) : null}

          {noMatch ? (
            <NoMatch catalog={catalog} query={q} location={location} onPick={(slug) => apply({ q: undefined, service: slug })} />
          ) : (
            <>
              <View style={{ gap: 12 }}>
                <Text size="sm" color="inkSoft" accessibilityLiveRegion="polite" testID="find-count">
                  {countLine}
                </Text>
                <Filters
                  emergency={emergency}
                  emergencyOffered={emergencyOffered}
                  sort={sort}
                  canSortByDistance={Boolean(point)}
                  onChange={apply}
                />
              </View>

              {fallback && placeName ? (
                <InfoBox icon={MapPinOff}>{`No one lists ${placeName} in their area yet. These are the closest.`}</InfoBox>
              ) : null}

              {rows.map((r) => (
                <ProCard key={r.business.slug} business={r.business} km={r.km} />
              ))}

              {rows.length === 0 ? (
                <View style={{ gap: 4, alignItems: "center", borderRadius: radii["3xl"], borderWidth: 1, borderStyle: "dashed", borderColor: colors.line, padding: 24 }}>
                  <Text weight="semibold" align="center">
                    {all.length ? "No pros match those filters yet." : "No pros are listed yet."}
                  </Text>
                  <Text size="sm" color="inkSoft" align="center">
                    Post your job anyway. It goes to every pro who covers your area, including new ones as they join.
                  </Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, marginTop: 12 }}>
                    {emergency ? (
                      <Button size="sm" variant="secondary" onPress={() => apply({ emergency: false })}>
                        Show all pros
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      testID="find-post-job"
                      onPress={() =>
                        router.push(
                          requestHref({
                            service: inView.length === 1 ? inView[0].slug : undefined,
                            q: q || undefined,
                            location,
                            urgency: emergency ? "emergency" : undefined,
                          }),
                        )
                      }
                    >
                      Post a job
                    </Button>
                  </View>
                </View>
              ) : null}
            </>
          )}
        </>
      )}
    </Screen>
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
  sort,
}: {
  q: string;
  service?: Service;
  location?: LocationValue;
  emergency: boolean;
  sort?: string;
}) {
  const catalog = useCatalog();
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
  }

  function go(value: ServiceSearchValue = what) {
    const next = locationToSend(where);
    if (value.listing) {
      router.push(requestHref({ service: value.service, listing: value.listing, pro: value.pro, location: next }));
      return;
    }
    if (value.pro) {
      router.push(proHref(value.pro));
      return;
    }
    showSearch(
      {
        q: value.q,
        service: getService(catalog, value.service)?.slug,
        location: next,
        emergency,
        sort: sort === "nearest" && !coords(next) ? undefined : sort,
      },
      catalog,
    );
  }

  return <SearchBar what={what} where={where} onWhatChange={setWhat} onWhereChange={setWhere} onSearch={go} submitOnPick testID="find-search" />;
}

// The emergency filter and the order. They show the new value straight
// away, while the params (which drive the results) catch up.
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
  const options = (Object.keys(sorts) as Sort[]).filter((value) => value !== "nearest" || canSortByDistance);
  return (
    <View style={{ gap: 8 }}>
      {emergencyOffered ? (
        <View style={{ flexDirection: "row" }}>
          <Chip
            selected={emergency}
            multiple
            onPress={() => onChange({ emergency: !emergency })}
            icon={<Siren size={16} color={emergency ? colors.white : colors.red600} />}
          >
            Emergency call-outs
          </Chip>
        </View>
      ) : null}
      <Chips
        label="Sort by"
        options={options.map((value) => ({ value, label: sorts[value] }))}
        value={sort}
        onChange={(value) => value && onChange({ sort: value === "recommended" ? undefined : value })}
        required
      />
    </View>
  );
}

// Every service, for browsing without a search, in one row to swipe.
function ServiceRow({ services, selected, onPick }: { services: Service[]; selected?: string; onPick: (slug: string | undefined) => void }) {
  const scroller = useRef<ScrollView>(null);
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
    <ScrollView
      ref={scroller}
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel="Services"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ marginHorizontal: -16 }}
      contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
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
            icon={<ServiceIcon icon={s.icon} size={16} color={selected === s.slug ? colors.white : colors.inkSoft} />}
          >
            {s.name}
          </Chip>
        </View>
      ))}
    </ScrollView>
  );
}

function UnknownPlace({ label, onPick }: { label: string; onPick: (location: LocationValue) => void }) {
  const suggestions = suggestPlaces(label, 3);
  return (
    <Notice tone="warning" icon={MapPinOff}>
      <Text size="sm" style={{ color: colors.amber900 }}>
        We couldn&apos;t find “{label}”, so these pros aren&apos;t filtered by distance.
        {suggestions.length > 0 ? " Did you mean:" : ""}
      </Text>
      {suggestions.length > 0 ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6 }}>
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
  location,
  onPick,
}: {
  catalog: Catalog;
  query: string;
  location?: LocationValue;
  onPick: (slug: string) => void;
}) {
  const closest = closestServices(catalog, query, 6);
  return (
    <View style={{ gap: 12, borderRadius: radii["3xl"], borderWidth: 1, borderStyle: "dashed", borderColor: colors.line, padding: 20 }} testID="find-no-match">
      <View style={{ alignItems: "center", gap: 6 }}>
        <SearchX size={32} color={colors.inkSoft} />
        <Text size="lg" weight="semibold" align="center" accessibilityRole="header">
          We couldn&apos;t find “{query}”
        </Text>
        <Text size="sm" color="inkSoft" align="center">
          {closest.close ? "These are the closest services on LekkerFix." : "These are the services people ask for most."}
        </Text>
      </View>
      {closest.list.map((s) => (
        <Card key={s.slug} onPress={() => onPick(s.slug)} padded={false} style={{ padding: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ width: 40, height: 40, borderRadius: radii.xl, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center" }}>
              <ServiceIcon icon={s.icon} size={20} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text weight="medium">{s.name}</Text>
              <Text size="xs" color="inkSoft" numberOfLines={1}>
                {s.blurb}
              </Text>
            </View>
          </View>
        </Card>
      ))}
      <Text size="sm" color="inkSoft" align="center" style={{ marginTop: 8 }}>
        Not in the list? Post it anyway and local pros who take on odd jobs will reply.
      </Text>
      <Button onPress={() => router.push(requestHref({ q: query, location }))} style={{ alignSelf: "center" }}>
        Post a job anyway
      </Button>
    </View>
  );
}
