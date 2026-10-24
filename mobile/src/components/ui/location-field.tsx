import { useEffect, useRef, useState, type ReactNode } from "react";
import { Platform, View, type StyleProp, type ViewStyle } from "react-native";
import * as Location from "expo-location";
import { CircleAlert, LocateFixed, MapPin, MapPinHouse } from "lucide-react-native";
import { site } from "@shared/config";
import { normalize } from "@shared/fuzzy";
import { distanceKm, getPlace, locationFromText, nearestPlace, placeScore, suggestPlaces } from "@shared/places";
import type { LocationValue, Place } from "@shared/types";
import { colors } from "@/lib/theme";
import { Button } from "./button";
import { SuggestInput, type SuggestOption, type SuggestSection } from "./suggest-input";
import { Text } from "./text";

// The "Where?" box, like the website's <LocationInput>
// (src/components/location-input.tsx): suggests the closest suburbs as you
// type (typos forgiven), street addresses from the geocoder when it is
// reachable, and "Use my current location", which finds the phone's
// position and names the closest suburb. With `locateButton` that is also
// a button under the box, so it's there before anything is typed.
//
//   const [where, setWhere] = useState<LocationValue>({ label: "" });
//   <LocationField value={where} onChange={setWhere} />
//
// value.lat/lng are set once a place is picked or the typed text clearly
// names one; until then only the label is.

type Address = { key: string; label: string; detail: string; lat: number; lng: number };

const HERE_KEY = "here";
// Further than this from every known suburb counts as outside the service area.
const MAX_KM_FROM_PLACE = 60;
const ICON = 22;

function placeValue(p: { lat: number; lng: number }, label: string): LocationValue {
  return { label, lat: p.lat, lng: p.lng };
}

// Closest suburbs first. With a clear winner the weak extras are dropped.
function closestPlaces(query: string) {
  if (!query) return { list: [] as Place[], best: 0 };
  const scored = suggestPlaces(query, 6).map((p) => ({ p, score: placeScore(query, p) }));
  const best = scored[0]?.score ?? 0;
  const floor = best >= 0.75 ? best - 0.3 : 0.25;
  return { list: scored.filter((x) => x.score >= floor).map((x) => x.p), best };
}

type PhotonFeature = {
  geometry?: { coordinates?: number[] };
  properties?: Record<string, string | number | undefined>;
};

function toAddress(feature: PhotonFeature): Address | undefined {
  const [lng, lat] = feature.geometry?.coordinates ?? [];
  if (typeof lat !== "number" || typeof lng !== "number") return undefined;
  const [w, s, e, n] = site.geocoder.bbox;
  if (lng < w || lng > e || lat < s || lat > n) return undefined;

  const p = feature.properties ?? {};
  const str = (k: string) => (p[k] === undefined || p[k] === "" ? undefined : String(p[k]));
  const name = str("name");
  const street = str("street");
  const houseLine = street ? [str("housenumber"), street].filter(Boolean).join(" ") : undefined;
  const line = name ?? houseLine;
  if (!line) return undefined;
  // A suburb we already list locally.
  if (!houseLine && getPlace(line)) return undefined;

  const same = (a?: string, b?: string) => Boolean(a && b && normalize(a) === normalize(b));
  const area = [str("district"), str("locality"), str("city")].find((x) => x && !same(x, line));
  const label = area ? `${line}, ${area}` : line;
  const city = str("city");
  const detail = [name && houseLine ? houseLine : undefined, city && !same(city, area) && !same(city, line) ? city : undefined]
    .filter(Boolean)
    .join(", ");
  return { key: `address:${lat.toFixed(5)},${lng.toFixed(5)}:${label}`, label, detail: detail || str("state") || site.city, lat, lng };
}

function geocoderUrl(query: string) {
  const params = new URLSearchParams({
    q: query,
    limit: "5",
    lang: "en",
    bbox: site.geocoder.bbox.join(","),
    lat: String(site.center.lat),
    lon: String(site.center.lng),
  });
  return `${site.geocoder.url}?${params}`;
}

// Street-level suggestions, debounced. Failures are ignored: suburb
// suggestions work without them. After two failures it stops asking.
function useAddresses(query: string, enabled: boolean) {
  const [found, setFound] = useState<{ query: string; results: Address[] }>({ query: "", results: [] });
  const [pending, setPending] = useState<string | null>(null);
  const cache = useRef(new Map<string, Address[]>());
  const failures = useRef(0);

  useEffect(() => {
    if (!enabled || query.length < 3 || failures.current >= 2) return;
    const controller = new AbortController();
    const cached = cache.current.get(query);
    let timedOut = false;
    let limit: ReturnType<typeof setTimeout> | undefined;
    const timer = setTimeout(
      async () => {
        if (cached) {
          setFound({ query, results: cached });
          return;
        }
        setPending(query);
        limit = setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, 5000);
        try {
          const res = await fetch(geocoderUrl(query), { signal: controller.signal });
          if (!res.ok) throw new Error(`Geocoder returned ${res.status}`);
          const data: { features?: PhotonFeature[] } = await res.json();
          const seen = new Set<string>();
          const results: Address[] = [];
          for (const f of data.features ?? []) {
            const a = toAddress(f);
            if (!a || seen.has(normalize(a.label))) continue;
            seen.add(normalize(a.label));
            results.push(a);
          }
          failures.current = 0;
          cache.current.set(query, results);
          setFound({ query, results });
        } catch {
          if (timedOut || !controller.signal.aborted) failures.current++;
        } finally {
          clearTimeout(limit);
          setPending((p) => (p === query ? null : p));
        }
      },
      cached ? 0 : 300,
    );
    return () => {
      clearTimeout(timer);
      clearTimeout(limit);
      controller.abort();
    };
  }, [query, enabled]);

  const live = enabled && query.length >= 3;
  return { addresses: live && found.query === query ? found.results : [], loading: live && pending === query };
}

function withTimeout<T>(promise: Promise<T>, ms: number) {
  return Promise.race([promise, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))]);
}

// The phone's position, or a message saying why there isn't one.
async function currentPosition(): Promise<{ lat: number; lng: number } | { error: string }> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== "granted") return { error: "Location access is blocked. Type your suburb instead." };
    if (Platform.OS !== "web" && !(await Location.hasServicesEnabledAsync())) {
      return { error: "Location is turned off on your phone. Turn it on, or type your suburb instead." };
    }
    const recent = Platform.OS === "web" ? null : await Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000, requiredAccuracy: 1000 });
    const pos = recent ?? (await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 15_000));
    return { lat: pos.coords.latitude, lng: pos.coords.longitude };
  } catch {
    return { error: "We couldn't find your location. Type your suburb instead." };
  }
}

export function LocationField({
  value,
  onChange,
  onSubmit,
  label = "Where?",
  hideLabel = false,
  optional = false,
  placeholder = "For example: Claremont",
  hint,
  error,
  allowCurrentLocation = true,
  locateButton = false,
  remote = true,
  testID,
  style,
}: {
  value: LocationValue;
  onChange: (value: LocationValue) => void;
  // The keyboard's search key. The typed text is resolved to a place first.
  onSubmit?: () => void;
  label?: string;
  hideLabel?: boolean;
  // Adds "(optional)" after the label.
  optional?: boolean;
  placeholder?: string;
  hint?: ReactNode;
  error?: string | null;
  allowCurrentLocation?: boolean;
  // "Use my current location" as a secondary button under the box too
  // (testID `${testID}-locate`, or "use-location").
  locateButton?: boolean;
  // Street suggestions from the geocoder.
  remote?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const [focused, setFocused] = useState(false);
  const [locating, setLocating] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // Latest callbacks, for work that finishes after a render or two.
  const latest = useRef({ onChange, onSubmit });
  useEffect(() => {
    latest.current = { onChange, onSubmit };
  });

  const query = value.label.trim();
  const hasCoords = value.lat !== undefined && value.lng !== undefined;
  const { addresses, loading } = useAddresses(query, remote && focused && !hasCoords);

  const { list: local, best } = closestPlaces(query);
  const noMatch = Boolean(query) && !hasCoords && best < 0.45 && !addresses.length && !loading;

  const picks = new Map<string, LocationValue>();
  const sections: SuggestSection[] = [];
  if (allowCurrentLocation) {
    sections.push({
      key: "here",
      options: [{ key: HERE_KEY, label: "Use my current location", icon: <LocateFixed size={ICON} color={colors.brand700} /> }],
    });
  }
  const placeOptions: SuggestOption[] = local.map((p) => {
    const key = `place:${p.name}`;
    picks.set(key, placeValue(p, p.name));
    return { key, label: p.name, detail: p.area, icon: <MapPin size={ICON} color={colors.inkSoft} /> };
  });
  const addressOptions: SuggestOption[] = addresses
    .filter((a) => !local.some((p) => normalize(p.name) === normalize(a.label)))
    .map((a) => {
      picks.set(a.key, placeValue(a, a.label));
      return { key: a.key, label: a.label, detail: a.detail, icon: <MapPinHouse size={ICON} color={colors.inkSoft} /> };
    });
  const suburbs: SuggestSection = {
    key: "places",
    heading: noMatch ? "Closest places" : addressOptions.length ? "Suburbs" : undefined,
    options: placeOptions,
  };
  const streets: SuggestSection = { key: "addresses", heading: "Addresses", options: addressOptions };
  // Addresses first for a street search; suburbs first when the text is just a suburb.
  const words = (text: string) => normalize(text).split(" ").length;
  const suburbFirst = best >= 0.75 && Boolean(local[0]) && words(query) <= words(local[0].name);
  sections.push(...(suburbFirst ? [suburbs, streets] : [streets, suburbs]));
  const note = noMatch && !local.length ? "Add your suburb, like “Belmont Road, Rondebosch”." : undefined;

  async function locate() {
    setProblem(null);
    setLocating(true);
    const found = await currentPosition();
    setLocating(false);
    if ("error" in found) {
      setProblem(found.error);
      return;
    }
    const near = nearestPlace(found);
    if (distanceKm(found, near) > MAX_KM_FROM_PLACE) {
      setProblem(`You seem to be outside ${site.city}. Type a suburb instead.`);
      return;
    }
    latest.current.onChange(placeValue(found, `Near ${near.name}`));
  }

  function pick(key: string) {
    if (key === HERE_KEY) {
      void locate();
      return;
    }
    const next = picks.get(key);
    if (next) {
      setProblem(null);
      onChange(next);
    }
  }

  // Typed text that clearly names a suburb ("rondebsch", "12 Main Road,
  // Claremont") gets that suburb's position.
  function resolveTyped() {
    if (!query || hasCoords) return false;
    const resolved = locationFromText(query);
    if (resolved?.lat === undefined) return false;
    onChange(resolved);
    return true;
  }

  function submit() {
    // Let the parent re-render with the resolved place before it submits.
    if (resolveTyped()) setTimeout(() => latest.current.onSubmit?.(), 0);
    else onSubmit?.();
  }

  const status = locating ? (
    <Text color="inkSoft" accessibilityLiveRegion="polite">
      Finding your location...
    </Text>
  ) : problem ? (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
      <View style={{ paddingTop: 2 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <CircleAlert size={20} color={colors.danger} strokeWidth={2.25} />
      </View>
      <Text weight="semibold" color="danger" style={{ flex: 1, lineHeight: 24 }}>
        {problem}
      </Text>
    </View>
  ) : undefined;

  const field = (
    <SuggestInput
      label={label}
      hideLabel={hideLabel}
      optional={optional}
      value={value.label}
      onChangeText={(text) => {
        setProblem(null);
        onChange({ label: text });
      }}
      sections={sections}
      note={note}
      onPick={pick}
      onSubmit={onSubmit ? submit : undefined}
      onFocus={() => setFocused(true)}
      onBlur={(picked) => {
        setFocused(false);
        if (!picked) resolveTyped();
      }}
      busy={locating || loading}
      icon={<MapPin size={ICON} color={colors.inkSoft} />}
      placeholder={placeholder}
      hint={hint}
      error={error}
      status={status}
      returnKeyType={onSubmit ? "search" : "done"}
      testID={testID}
      style={locateButton ? undefined : style}
    />
  );
  if (!locateButton) return field;
  return (
    <View style={[{ gap: 12 }, style]}>
      {field}
      <Button
        variant="secondary"
        size="sm"
        icon={LocateFixed}
        onPress={() => void locate()}
        loading={locating}
        loadingText="Finding your location..."
        testID={testID ? `${testID}-locate` : "use-location"}
      >
        Use my current location
      </Button>
    </View>
  );
}
