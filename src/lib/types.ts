// Shared shapes for service categories, the businesses that offer them and
// the places they work. Categories, businesses and listings come from the
// database (see src/lib/server/catalog.ts); places live in src/lib/places.ts.

export type ServiceGroup = "repairs" | "home-help" | "outdoor" | "install" | "moving";

// How a service is booked:
// - callout: someone comes out to fix a problem (call-out fee + hourly), can be urgent
// - visit:   booked by the visit or by the hour, often recurring (cleaning, garden, pool)
// - quote:   priced per job after photos or a site visit (painting, removals, paving)
export type BookingType = "callout" | "visit" | "quote";

// A service category, such as Plumbing or Domestic workers. Admins manage
// the list; each business picks the ones it offers.
export type Service = {
  slug: string; // kebab-case, unique
  name: string; // "Plumbing", "Domestic workers"
  pro: string; // singular person noun: "Plumber", "Domestic worker"
  group: ServiceGroup;
  icon: ServiceIcon;
  blurb: string; // one short line: what they help with
  // Words people type for this service, including common misspellings and
  // local terms ("maid", "helper", "char", "electrition").
  keywords: string[];
  booking: BookingType;
  emergency: boolean; // emergency call-outs make sense for it
  problems: string[]; // common problems or requests; the last one is "Something else"
};

// fixed: bookable at a set price; from: a starting price; hourly: per hour;
// quote: priced per job.
export type PriceType = "fixed" | "from" | "hourly" | "quote";

// One of a business's own services, with its price.
export type Listing = {
  id: string;
  businessId: string;
  service: string; // category slug
  name: string;
  description: string;
  priceType: PriceType;
  price: number | null; // null for quote
  duration: string; // "About 1 hour", "Half a day"
};

// The checks an admin has confirmed for a business.
export type BusinessChecks = {
  id: boolean;
  background: boolean;
  licence: boolean;
  insurance: boolean;
};

// A business as the public sees it: approved, with no private details.
export type Business = {
  id: string;
  slug: string;
  name: string; // business name
  contactName: string; // the person behind it
  service: string; // main category slug
  services: string[]; // every category offered, main one first
  bio: string;
  base: string; // where they work from
  lat: number | null;
  lng: number | null;
  radiusKm: number; // how far from base they travel
  yearsExperience: number | null;
  languages: string[];
  licence: string;
  insuredFor: string;
  emergency: boolean;
  checks: BusinessChecks;
  color: string; // Tailwind bg-* class for the avatar
  joined: string; // ISO date
  // Lowest listed price, for cards. Missing when every listing is a quote.
  priceFrom?: { amount: number; type: Exclude<PriceType, "quote"> };
};

// Everything public, loaded once and shared by the whole site.
export type Catalog = {
  configured: boolean; // false until Supabase keys are set
  services: Service[];
  businesses: Business[];
  listings: Listing[];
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
export const serviceIcons = [
  "droplets",
  "plug",
  "hammer",
  "key",
  "washing-machine",
  "house",
  "paint-roller",
  "ruler",
  "grid",
  "glass",
  "sparkles",
  "spray-can",
  "sofa",
  "app-window",
  "bug",
  "trees",
  "waves",
  "axe",
  "brick-wall",
  "snowflake",
  "sun",
  "door-open",
  "cctv",
  "tv",
  "truck",
  "trash",
  "hard-hat",
  "umbrella",
  "baby",
  "paw-print",
  "flame",
  "tank",
  "hand-helping",
] as const;

export type ServiceIcon = (typeof serviceIcons)[number];

// --- Accounts and dashboards -------------------------------------------------

export type BusinessStatus = "pending" | "approved" | "suspended";

// A business with everything its owner and admins can see.
export type OwnBusiness = {
  id: string;
  ownerId: string;
  slug: string;
  name: string;
  contactName: string;
  phone: string;
  email: string;
  service: string; // main category slug
  bio: string;
  base: string;
  lat: number | null;
  lng: number | null;
  radiusKm: number;
  yearsExperience: number | null;
  languages: string[];
  licence: string;
  insuredFor: string;
  emergency: boolean;
  color: string;
  status: BusinessStatus;
  checks: BusinessChecks;
  note: string; // a message from the LekkerFix team, shown to the owner
  approvedAt: string | null;
  createdAt: string;
};

// A listing as its owner and admins see it, including hidden ones.
export type OwnListing = Listing & { active: boolean; position: number };

export type Role = "user" | "admin";

// Chosen at sign-up and fixed after that. Admins are "business" accounts
// whose role makes them admins.
export type AccountKind = "business" | "customer";

// A customer's saved details, filled into their next request. location.label
// is "" until they save an area.
export type CustomerDetails = {
  phone: string;
  address: string;
  location: LocationValue;
};

export type Account = {
  id: string;
  email: string;
  name: string;
  role: Role;
  kind: AccountKind;
  business: OwnBusiness | null;
  customer: CustomerDetails | null; // customer accounts only
};

// What the request form fills in for a signed-in customer. Every value can
// still be changed for one request, such as one for a parent.
export type CustomerPrefill = CustomerDetails & { name: string };

// --- Requests and quotes -----------------------------------------------------

// Callout services use emergency/today/week/flexible; quote services use
// asap/week/month/flexible. Visit services pick a date instead.
export type Urgency = "emergency" | "today" | "asap" | "week" | "month" | "flexible";

export type VisitFrequency = "once" | "weekly" | "fortnightly" | "monthly";

export type Visit = { frequency: VisitFrequency; date: string; hours: number };

export type JobStatus = "open" | "booked" | "done" | "cancelled";

// fixed: the full price; estimate: price to priceMax, confirmed on site;
// callout: call-out fee, labour and parts on top; per_visit; hourly.
export type QuoteType = "fixed" | "estimate" | "callout" | "per_visit" | "hourly";

export type QuoteStatus = "sent" | "accepted" | "declined" | "withdrawn";

// The two sides of a booking.
export type Party = "customer" | "business";

// A booked job's confirmed time. startsAt is null only for jobs booked
// before quotes carried a time. `move` is a new time one side has asked
// for, waiting for the other side to accept or turn it down.
export type Appointment = {
  startsAt: string | null;
  hours: number | null;
  move: { startsAt: string; by: Party; note: string } | null;
};

// A listing as booked, copied onto the request.
export type BookedListing = {
  id: string | null; // null once the business deletes the listing
  name: string;
  price: number | null;
  priceType: PriceType;
  duration: string;
};

// The parts of a request everyone involved can see.
export type JobSummary = {
  id: string;
  number: number;
  service: string; // category slug
  title: string;
  problem: string;
  description: string;
  listing: BookedListing | null;
  urgency: Urgency | null;
  timeWindow: string;
  visit: Visit | null;
  location: LocationValue; // suburb or area, never the street address
  status: JobStatus;
  // Booked and done jobs only, and for a business only when it's theirs.
  appointment: Appointment | null;
  // Cancelled jobs: who cancelled, and the reason given for a booked one.
  cancelledBy: Party | null;
  cancelReason: string;
  photos: string[];
  createdAt: string;
};

// A business as shown on a quote: public details only.
export type QuoteBusiness = {
  id: string;
  slug: string;
  name: string;
  contactName: string;
  color: string;
  base: string;
  lat: number | null;
  lng: number | null;
  yearsExperience: number | null;
  licence: string;
  insuredFor: string;
  checks: BusinessChecks;
  listed: boolean; // approved and on the site
};

export type Quote = {
  id: string;
  status: QuoteStatus;
  priceType: QuoteType;
  price: number;
  priceMax: number | null;
  message: string;
  available: string;
  // The day and time the business offers to come, and roughly how long it
  // takes. Null on quotes sent before quotes carried a time.
  startsAt: string | null;
  hours: number | null;
  createdAt: string;
};

// What the customer sees on their request's page.
export type CustomerJob = JobSummary & {
  address: string;
  accessNotes: string;
  name: string;
  phone: string;
  requested: { slug: string; name: string } | null; // the business they asked for
  requestedGone?: boolean; // the business they asked has left LekkerFix; ask-everyone sends it to others
  matching: number; // businesses the request was sent to
  declinedBy: string[]; // businesses asked directly that turned it down
  quotes: (Quote & { business: QuoteBusiness; phone?: string })[]; // phone once booked
};

// One of a customer's requests, for the list of requests in their account.
export type RequestListItem = {
  id: string;
  number: number;
  service: string; // category slug
  title: string;
  status: JobStatus;
  createdAt: string;
  quotes: number; // quotes to compare: sent, from businesses still listed
  bookedWith: string | null; // the booked business's name
  startsAt: string | null; // the booked appointment's time
};

// How a request's page offers to save it to an account:
// - yours: the signed-in customer has it in their account;
// - can-save: a signed-in customer, and the request isn't in any account;
// - guest: nobody signed in, and the request isn't in any account;
// - null: anything else (it's in someone else's account, or a business or
//   admin is signed in).
export type RequestSaveState = "yours" | "can-save" | "guest" | null;

// What a business sees of a request. Its id is the lead's own, never the
// customer's private link, and its location has no lat/lng until the
// customer books this business (km says how far it is).
export type Lead = JobSummary & {
  km?: number;
  customerFirstName: string;
  direct: boolean; // the customer asked for this business
  myQuote: Quote | null;
  quoteCount: number;
  // Shared once the customer books this business.
  contact: { name: string; phone: string; address: string; accessNotes: string } | null;
};
