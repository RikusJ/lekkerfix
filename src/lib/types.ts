// Shared shapes for the catalog of services, the pros who offer them and
// the places they work. Content lives in src/lib/catalog/.

export type ServiceGroup = "repairs" | "home-help" | "outdoor" | "install" | "moving";

// How a service is booked:
// - callout: someone comes out to fix a problem (call-out fee + hourly), can be urgent
// - visit:   booked by the visit or by the hour, often recurring (cleaning, garden, pool)
// - quote:   priced per job after photos or a site visit (painting, removals, paving)
export type BookingType = "callout" | "visit" | "quote";

export type FixedJob = {
  id: string; // unique within its service, kebab-case
  name: string;
  price: number; // in the site currency, whole units
  duration: string; // "About 1 hour", "4 hours", "Half a day"
  includes: string;
  // Booked as a regular visit (visit services only), priced per visit.
  repeats?: "weekly" | "fortnightly" | "monthly";
};

export type Service = {
  slug: string; // kebab-case, unique across the catalog
  name: string; // "Plumbing", "Domestic workers"
  pro: string; // singular person noun: "Plumber", "Domestic worker"
  group: ServiceGroup;
  icon: ServiceIcon;
  blurb: string; // one short line: what they help with
  // Words people type for this service, including common misspellings and
  // local terms ("maid", "helper", "char", "electrition").
  keywords: string[];
  booking: BookingType;
  emergency: boolean; // offers emergency call-outs
  problems: string[]; // 5 to 8 common problems or requests; last one is "Something else"
  fixedJobs: FixedJob[]; // 2 to 4 jobs bookable at a set price
  priceFrom: number; // lowest typical price, for cards
  priceUnit: string; // what priceFrom buys: "call-out", "per visit", "per hour", "quote"
};

export type Review = {
  name: string; // "Lerato K."
  suburb: string;
  rating: number; // 1 to 5
  date: string; // "2 Oct 2026"
  job: string;
  text: string;
};

export type Pro = {
  slug: string; // unique, kebab-case from the person's name
  name: string;
  business: string;
  service: string; // primary service slug
  alsoServices?: string[]; // other service slugs they offer
  rating: number;
  reviewCount: number;
  jobsDone: number;
  yearsExperience: number;
  priceFrom: number;
  priceUnit: string; // "call-out", "per full day", "per visit", "per hour", "quote"
  hourlyRate?: number; // for callout services: labour per hour after the call-out
  responseMins: number;
  emergency: boolean;
  nextAvailable: string; // "Today, 14:00 to 16:00", "Tomorrow, 08:00 to 10:00"
  base: string; // must be a place name from src/lib/places.ts
  lat: number;
  lng: number;
  radiusKm: number; // how far from base they travel
  licence?: string; // trade registration, where the trade has one
  insuredFor?: string; // "R5 million public liability"
  backgroundChecked: boolean; // criminal record check, required for home help
  languages: string[];
  bio: string;
  color: string; // Tailwind bg-* class for the avatar
  reviews: Review[];
};

export type Place = {
  name: string; // suburb or town
  area: string; // region it sits in, shown as secondary text
  lat: number;
  lng: number;
  aliases?: string[]; // other names and postal codes ("CBD", "Stellies", "7700")
};

// A location the customer chose. lat/lng are missing while they are still
// typing free text that has not been matched to a place.
export type LocationValue = {
  label: string;
  lat?: number;
  lng?: number;
};

// Icon keys mapped to lucide icons in src/components/service-icon.tsx.
export type ServiceIcon =
  | "droplets"
  | "plug"
  | "hammer"
  | "key"
  | "washing-machine"
  | "house"
  | "paint-roller"
  | "ruler"
  | "grid"
  | "glass"
  | "sparkles"
  | "spray-can"
  | "sofa"
  | "app-window"
  | "bug"
  | "trees"
  | "waves"
  | "axe"
  | "brick-wall"
  | "snowflake"
  | "sun"
  | "door-open"
  | "cctv"
  | "tv"
  | "truck"
  | "trash"
  | "hard-hat"
  | "umbrella"
  | "baby"
  | "paw-print"
  | "flame"
  | "tank"
  | "hand-helping";
