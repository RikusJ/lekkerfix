// Building and reading the query strings that carry a search between pages.
import { getService } from "./data";
import { normalize } from "./fuzzy";
import { locationFromText } from "./places";
import type { Catalog, LocationValue } from "./types";

// When the search is for: the home search's third box. "emergency" also
// keeps only businesses that do emergency call-outs.
export const whenOptions = [
  { value: "", label: "Any time" },
  { value: "today", label: "Today" },
  { value: "week", label: "This week" },
  { value: "emergency", label: "Emergency, now" },
] as const;
export type When = (typeof whenOptions)[number]["value"];

export function readWhen(params: URLSearchParams): When {
  const raw = params.get("when") ?? (params.get("emergency") === "1" ? "emergency" : "");
  return whenOptions.find((w) => w.value === raw)?.value ?? "";
}

// The day picked on the results page's day tabs, as YYYY-MM-DD. Booking
// starts on it; businesses have no calendars, so it doesn't filter.
export function readDay(params: URLSearchParams) {
  const day = params.get("day") ?? "";
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : undefined;
}

export type ProsQuery = {
  q?: string;
  service?: string;
  location?: LocationValue;
  emergency?: boolean;
  when?: When;
  day?: string;
  sort?: string;
};

export type RequestQuery = {
  service?: string;
  listing?: string; // a business's listing id
  pro?: string; // a business slug
  urgency?: string;
  day?: string;
  q?: string;
  location?: LocationValue;
};

function setLocation(params: URLSearchParams, location?: LocationValue) {
  if (!location?.label.trim()) return;
  params.set("loc", location.label.trim());
  if (location.lat !== undefined && location.lng !== undefined) {
    params.set("lat", location.lat.toFixed(5));
    params.set("lng", location.lng.toFixed(5));
  }
}

function withParams(path: string, params: URLSearchParams) {
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

// Text that only repeats the picked service's name adds nothing to a search.
export function searchText(q: string | undefined, service: string | undefined, catalog?: Catalog) {
  const text = q?.trim();
  if (!text) return undefined;
  const picked = catalog && getService(catalog, service);
  return picked && [picked.name, picked.pro].some((n) => normalize(n) === normalize(text)) ? undefined : text;
}

// Pass the catalog to drop search text that only names the chosen service.
export function prosHref({ q, service, location, emergency, when, day, sort }: ProsQuery = {}, catalog?: Catalog) {
  const params = new URLSearchParams();
  const text = searchText(q, service, catalog);
  if (text) params.set("q", text);
  if (service) params.set("service", service);
  setLocation(params, location);
  if (emergency || when === "emergency") params.set("emergency", "1");
  else if (when) params.set("when", when);
  if (day) params.set("day", day);
  if (sort) params.set("sort", sort);
  return withParams("/pros", params);
}

// A business's page, keeping where and when the customer searched for, so
// booking from it starts with them.
export function proHref(slug: string, { location, when, day }: { location?: LocationValue; when?: When; day?: string } = {}) {
  const params = new URLSearchParams();
  setLocation(params, location);
  if (when) params.set("when", when);
  if (day) params.set("day", day);
  return withParams(`/pros/${slug}`, params);
}

export function requestHref({ service, listing, pro, urgency, day, q, location }: RequestQuery = {}) {
  const params = new URLSearchParams();
  if (service) params.set("service", service);
  if (listing) params.set("listing", listing);
  if (pro) params.set("pro", pro);
  if (urgency) params.set("urgency", urgency);
  if (day) params.set("day", day);
  if (q?.trim()) params.set("q", q.trim());
  setLocation(params, location);
  return withParams("/request", params);
}

function coordinate(params: URLSearchParams, key: string, limit: number) {
  const raw = params.get(key)?.trim();
  if (!raw) return undefined;
  const n = Number(raw);
  return Number.isFinite(n) && Math.abs(n) <= limit ? n : undefined;
}

// Reads loc/lat/lng (and "area" from older links). Text without
// coordinates is resolved to a place when it names one.
export function readLocation(params: URLSearchParams): LocationValue | undefined {
  const label = (params.get("loc") ?? params.get("area"))?.trim();
  if (!label) return undefined;
  const lat = coordinate(params, "lat", 90);
  const lng = coordinate(params, "lng", 180);
  if (lat !== undefined && lng !== undefined) return { label, lat, lng };
  return locationFromText(label);
}

// A business's address with its suburb added when the address doesn't name
// it, so "24 Main Road" reads (and is found) as "24 Main Road, Claremont".
export function fullAddress({ address, base }: { address: string; base: string }) {
  return base && !normalize(address).includes(normalize(base)) ? `${address}, ${base}` : address;
}

// Directions in Google Maps to a business's address.
export function directionsHref(business: { address: string; base: string }) {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(fullAddress(business))}`;
}
