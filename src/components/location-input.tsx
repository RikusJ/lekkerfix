"use client";

// Free-text "Where?" box. Suggests the closest suburbs as you type (typos
// forgiven), street addresses from the geocoder when it is reachable, and
// the person's current location.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CircleAlert, LocateFixed, MapPin, MapPinHouse } from "lucide-react";
import { Combobox, type ComboboxOption, type ComboboxSection } from "./combobox";
import { site } from "@/lib/config";
import { normalize } from "@/lib/fuzzy";
import { distanceKm, getPlace, locationFromText, nearestPlace, placeScore, suggestPlaces } from "@/lib/places";
import type { LocationValue, Place } from "@/lib/types";

type Props = {
  value: LocationValue;
  onChange: (value: LocationValue) => void;
  onSubmit?: () => void;
  placeholder?: string;
  id?: string;
  label?: string;
  className?: string;
  inputClassName?: string;
  allowCurrentLocation?: boolean;
  remote?: boolean;
  showLabel?: boolean;
  optional?: boolean;
  hint?: ReactNode;
  invalid?: boolean;
  describedBy?: string;
};

type Address = { key: string; label: string; detail: string; lat: number; lng: number };

const HERE_KEY = "here";
// Further than this from every known suburb counts as outside the service area.
const MAX_KM_FROM_PLACE = 60;

function placeValue(p: { lat: number; lng: number }, label: string): LocationValue {
  return { label, lat: p.lat, lng: p.lng };
}

// Closest suburbs first. With a clear winner the weak extras are dropped, so
// "clare" shows Claremont rather than every place in an area called "Cape".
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
  return {
    key: `address:${lat.toFixed(5)},${lng.toFixed(5)}:${label}`,
    label,
    detail: detail || str("state") || site.city,
    lat,
    lng,
  };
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

// Street-level suggestions, debounced. Failures are ignored: the geocoder
// may be offline or blocked, and suburb suggestions work without it. After
// two failures it stops asking.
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
  return {
    addresses: live && found.query === query ? found.results : [],
    loading: live && pending === query,
  };
}

export function LocationInput({
  value,
  onChange,
  onSubmit,
  placeholder = "For example: Rondebosch",
  id,
  label = "Where?",
  className,
  inputClassName,
  allowCurrentLocation = true,
  remote = true,
  showLabel,
  optional,
  hint,
  invalid,
  describedBy,
}: Props) {
  const [focused, setFocused] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Latest callbacks, for work that finishes after a render or two.
  const latest = useRef({ onChange, onSubmit });
  useEffect(() => {
    latest.current = { onChange, onSubmit };
  });

  const query = value.label.trim();
  const hasCoords = value.lat !== undefined && value.lng !== undefined;
  const { addresses, loading } = useAddresses(query, remote && focused && !hasCoords);
  const canLocate = allowCurrentLocation && typeof navigator !== "undefined" && "geolocation" in navigator;

  const { list: local, best } = closestPlaces(query);
  const noMatch = Boolean(query) && !hasCoords && best < 0.45 && !addresses.length && !loading;

  const picks = new Map<string, LocationValue>();
  const sections: ComboboxSection[] = [];
  if (canLocate) {
    sections.push({
      key: "here",
      options: [{ key: HERE_KEY, label: "Use my current location", icon: <LocateFixed className="size-5" /> }],
    });
  }
  const placeOptions: ComboboxOption[] = local.map((p) => {
    const key = `place:${p.name}`;
    picks.set(key, placeValue(p, p.name));
    return { key, label: p.name, detail: p.area, icon: <MapPin className="size-5" /> };
  });
  const addressOptions: ComboboxOption[] = addresses
    .filter((a) => !local.some((p) => normalize(p.name) === normalize(a.label)))
    .map((a) => {
      picks.set(a.key, placeValue(a, a.label));
      return { key: a.key, label: a.label, detail: a.detail, icon: <MapPinHouse className="size-5" /> };
    });
  const suburbs: ComboboxSection = {
    key: "places",
    heading: noMatch ? "Closest places" : addressOptions.length ? "Suburbs" : undefined,
    options: placeOptions,
  };
  const streets: ComboboxSection = { key: "addresses", heading: "Addresses", options: addressOptions };
  // Addresses go first for a street search ("belmont road", "12 Belmont
  // Road, Rondebosch"); suburbs first when the text is just a suburb.
  const words = (text: string) => normalize(text).split(" ").length;
  const suburbFirst = best >= 0.75 && Boolean(local[0]) && words(query) <= words(local[0].name);
  sections.push(...(suburbFirst ? [suburbs, streets] : [streets, suburbs]));
  // Nothing to suggest at all, such as a street name on its own.
  const note: ReactNode = noMatch && !local.length ? "Add your suburb, like “Belmont Road, Rondebosch”." : undefined;

  function locate() {
    const geo = typeof navigator !== "undefined" ? navigator.geolocation : undefined;
    if (!geo) return;
    setError(null);
    setLocating(true);
    geo.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const near = nearestPlace(point);
        if (distanceKm(point, near) > MAX_KM_FROM_PLACE) {
          setError(`You seem to be outside ${site.city}. Type a suburb instead.`);
          return;
        }
        latest.current.onChange(placeValue(point, `Near ${near.name}`));
      },
      (err) => {
        setLocating(false);
        setError(
          err.code === err.PERMISSION_DENIED
            ? "Location access is blocked. Type your suburb instead."
            : "We couldn't find your location. Type your suburb instead.",
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }

  function pick(key: string) {
    if (key === HERE_KEY) {
      locate();
      return;
    }
    const next = picks.get(key);
    if (next) {
      setError(null);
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

  const status = locating ? "Finding your location..." : error;

  return (
    <Combobox
      id={id}
      label={label}
      value={value.label}
      onValueChange={(text) => {
        setError(null);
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
      icon={<MapPin className="size-5" />}
      placeholder={placeholder}
      className={className}
      inputClassName={inputClassName}
      enterKeyHint={onSubmit ? "search" : "done"}
      showLabel={showLabel}
      optional={optional}
      hint={hint}
      invalid={invalid}
      describedBy={describedBy}
      status={
        status && (
          <p className={error ? "field-error" : "mt-2 text-body-sm text-ink-soft"} role="status">
            {error && <CircleAlert className="mt-px size-[1.375rem] shrink-0" aria-hidden />}
            {status}
          </p>
        )
      }
    />
  );
}
