// The app's screens and the links between them (expo-router paths). The
// search params match the website's (src/lib/urls.ts), so a search or
// request can be passed between screens the same way:
//
//   router.push(findHref({ q, service, location }));
//   router.push(requestHref({ service, pro, location }));   // from @shared/urls: "/request?..." is the app's path too
//   const location = readLocation(searchParams(useLocalSearchParams()));
import { proHref as webProHref, prosHref, type ProsQuery, type When } from "@shared/urls";
import type { Catalog, LocationValue } from "@shared/types";

export { readDay, readLocation, readWhen, requestHref, whenOptions, type ProsQuery, type RequestQuery, type When } from "@shared/urls";

// The "Find a pro" tab with a search: q, service, loc/lat/lng, emergency, when, sort.
export function findHref(query: ProsQuery = {}, catalog?: Catalog) {
  return prosHref(query, catalog).replace(/^\/pros/, "/find");
}

// A business's page, keeping where and when the customer searched for, so
// booking from it starts with them.
export const proHref = (slug: string, search: { location?: LocationValue; when?: When; day?: string } = {}) =>
  webProHref(encodeURIComponent(slug), search);
// A customer's request (the website's /jobs/[id]).
export const jobHref = (id: string) => `/jobs/${encodeURIComponent(id)}`;

export const businessHref = {
  home: "/business", // the business tab
  login: "/business/login",
  signup: "/business/signup",
  forgotPassword: "/business/forgot-password",
  lead: (id: string) => `/business/leads/${encodeURIComponent(id)}`,
  schedule: "/business/schedule", // confirmed appointments, day by day
  services: "/business/services",
  newService: "/business/services/new",
  service: (id: string) => `/business/services/${encodeURIComponent(id)}`,
  profile: "/business/profile",
  account: "/business/account",
  howItWorks: "/business/how-it-works", // the pitch, from the signed-out Account tab
  photos: "/business/photos", // logo, cover and photos of their work
} as const;

// A new Google login chooses customer or business here.
export const welcomeHref = "/welcome";

export const customerHref = {
  // ?job= saves that request to the new account.
  signup: (job?: string) => (job ? `/customer/signup?job=${encodeURIComponent(job)}` : "/customer/signup"),
  // The one log-in screen, for every kind of account.
  login: businessHref.login,
} as const;

type Params = Record<string, string | string[] | undefined>;

// useLocalSearchParams() as URLSearchParams, for readLocation() and the like.
export function searchParams(params: Params) {
  const out = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) value.forEach((v) => out.append(key, v));
    else if (value !== undefined) out.set(key, value);
  }
  return out;
}

// One search param as a string ("" when missing): expo-router gives an
// array when a param is repeated.
export function param(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}
