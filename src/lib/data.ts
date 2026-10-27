// Lookups over the catalog (categories, approved businesses and their
// listings). Safe on the server and in the browser: the catalog itself is
// loaded on the server by src/lib/server/catalog.ts and shared with client
// components through <CatalogProvider>.
import { distanceKm } from "./places";
import type { Business, Catalog, Listing, Service, ServiceGroup } from "./types";

export type {
  BookingType,
  Business,
  BusinessChecks,
  Catalog,
  Listing,
  LocationValue,
  Place,
  PriceType,
  Service,
  ServiceGroup,
} from "./types";

export const groups: { slug: ServiceGroup; name: string; blurb: string }[] = [
  { slug: "repairs", name: "Repairs and trades", blurb: "When something breaks" },
  { slug: "home-help", name: "Cleaning and home help", blurb: "Help around the house" },
  { slug: "outdoor", name: "Garden and outdoor", blurb: "Gardens, pools and trees" },
  { slug: "install", name: "Installs and tech", blurb: "Power, security and comfort" },
  { slug: "moving", name: "Moving and removals", blurb: "Moving house and clearing out" },
];

// How far a business can say it travels, in km.
export const radiusOptions = [5, 10, 15, 20, 30, 50, 80, 150];

export const emptyCatalog: Catalog = { configured: false, services: [], businesses: [], listings: [] };

export function getService(catalog: Catalog, slug: string | null | undefined) {
  return slug ? catalog.services.find((s) => s.slug === slug) : undefined;
}

export function servicesInGroup(catalog: Catalog, group: ServiceGroup) {
  return catalog.services.filter((s) => s.group === group);
}

export function getBusiness(catalog: Catalog, slug: string | null | undefined) {
  return slug ? catalog.businesses.find((b) => b.slug === slug) : undefined;
}

export function getListing(catalog: Catalog, id: string | null | undefined) {
  return id ? catalog.listings.find((l) => l.id === id) : undefined;
}

export function offers(business: Business, service: string) {
  return business.services.includes(service);
}

export function businessesFor(catalog: Catalog, service: string) {
  return catalog.businesses.filter((b) => offers(b, service));
}

export function listingsOf(catalog: Catalog, business: Business) {
  return catalog.listings.filter((l) => l.businessId === business.id);
}

// A business's prices for one service, the ones worth comparing first: set
// and starting prices from low to high, then hourly rates, then the rest.
export function pricesFor(catalog: Catalog, business: Business, service: string) {
  const rank = (l: Listing) => (l.priceType === "fixed" || l.priceType === "from" ? 0 : l.priceType === "hourly" ? 1 : 2);
  return catalog.listings
    .filter((l) => l.businessId === business.id && l.service === service)
    .sort((a, b) => rank(a) - rank(b) || (a.price ?? 0) - (b.price ?? 0));
}

export function businessOf(catalog: Catalog, listing: Listing) {
  return catalog.businesses.find((b) => b.id === listing.businessId);
}

export type BusinessWithDistance = { business: Business; km?: number; covers: boolean };

// Businesses with their distance from a point. A business "covers" the
// point when it is inside their travel radius. Without a point, or without
// a known base, everyone covers.
export function withDistance(list: Business[], point?: { lat: number; lng: number }): BusinessWithDistance[] {
  return list.map((business) => {
    const { lat, lng } = business;
    if (!point || lat === null || lng === null) return { business, covers: true };
    const km = Math.round(distanceKm(point, { lat, lng }) * 10) / 10;
    return { business, km, covers: km <= business.radiusKm };
  });
}

// "Plumber" -> "plumbers", "Handyman" -> "handymen", "TV installer" -> "TV installers".
export function proNoun(service: Pick<Service, "pro"> | undefined, plural = false) {
  const noun = service?.pro ?? "Pro";
  const lower = /^[A-Z][A-Z]/.test(noun) ? noun : noun.charAt(0).toLowerCase() + noun.slice(1);
  if (!plural) return lower;
  return lower.endsWith("man") ? `${lower.slice(0, -3)}men` : `${lower}s`;
}
