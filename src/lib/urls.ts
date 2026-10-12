// Building and reading the query strings that carry a search between pages.
import { getService } from "./data";
import { normalize } from "./fuzzy";
import { locationFromText } from "./places";
import type { LocationValue } from "./types";

export type ProsQuery = {
  q?: string;
  service?: string;
  location?: LocationValue;
  emergency?: boolean;
  sort?: string;
};

export type RequestQuery = {
  service?: string;
  job?: string;
  pro?: string;
  urgency?: string;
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
export function searchText(q: string | undefined, service: string | undefined) {
  const text = q?.trim();
  if (!text) return undefined;
  const picked = getService(service);
  return picked && [picked.name, picked.pro].some((n) => normalize(n) === normalize(text)) ? undefined : text;
}

export function prosHref({ q, service, location, emergency, sort }: ProsQuery = {}) {
  const params = new URLSearchParams();
  const text = searchText(q, service);
  if (text) params.set("q", text);
  if (service) params.set("service", service);
  setLocation(params, location);
  if (emergency) params.set("emergency", "1");
  if (sort) params.set("sort", sort);
  return withParams("/pros", params);
}

export function requestHref({ service, job, pro, urgency, q, location }: RequestQuery = {}) {
  const params = new URLSearchParams();
  if (service) params.set("service", service);
  if (job) params.set("job", job);
  if (pro) params.set("pro", pro);
  if (urgency) params.set("urgency", urgency);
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
