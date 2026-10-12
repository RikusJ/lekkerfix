// Catalog lookups. Mock data for the prototype: everything here will come
// from the database once the backend exists.
import { groups, pros, services } from "./catalog";
import { distanceKm } from "./places";
import type { Pro, ServiceGroup } from "./types";

export { groups, pros, services };
export type { BookingType, FixedJob, Place, Pro, Review, Service, ServiceGroup, LocationValue } from "./types";

export function getService(slug: string | null | undefined) {
  return services.find((s) => s.slug === slug);
}

export function servicesInGroup(group: ServiceGroup) {
  return services.filter((s) => s.group === group);
}

export function getPro(slug: string | null | undefined) {
  return pros.find((p) => p.slug === slug);
}

export function offers(pro: Pro, service: string) {
  return pro.service === service || Boolean(pro.alsoServices?.includes(service));
}

export function prosForService(service: string) {
  return pros.filter((p) => offers(p, service));
}

export type ProWithDistance = { pro: Pro; km?: number; covers: boolean };

// Pros with their distance from a point. A pro "covers" the point when it
// is inside their travel radius. Without a point, everyone covers.
export function withDistance(list: Pro[], point?: { lat: number; lng: number }): ProWithDistance[] {
  return list.map((pro) => {
    if (!point) return { pro, covers: true };
    const km = Math.round(distanceKm(point, pro) * 10) / 10;
    return { pro, km, covers: km <= pro.radiusKm };
  });
}
