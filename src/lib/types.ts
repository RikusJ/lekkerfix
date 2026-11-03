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

// fixed: a set price; from: a starting price; hourly: per hour; quote: no
// set price, agreed with each customer (shown as "Price on request").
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
  // Street address customers can visit (a shop or workshop); "" for none.
  address: string;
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
  // Lowest listed price, for cards. Missing when no listing has a price.
  priceFrom?: { amount: number; type: Exclude<PriceType, "quote"> };
  // Photo addresses on the website (/photos/<id>): logo, cover and up to
  // 12 photos of their work. Null or empty when they haven't added any.
  logo: string | null;
  cover: string | null;
  photos: string[];
  // From customers' reviews of finished jobs. Null until the first review.
  rating: Rating | null;
};

export type Rating = { average: number; count: number };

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
  address: string;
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
  // A login made with Google that hasn't said yet whether it's a customer
  // or a business. Ask, then set it (once).
  chooseKind: boolean;
};

// What the request form fills in for a signed-in customer. Every value can
// still be changed for one request, such as one for a parent.
export type CustomerPrefill = CustomerDetails & { name: string };

// --- Requests ------------------------------------------------------------------

// Callout services use emergency/today/week/flexible; quote services use
// asap/week/month/flexible. Visit services pick a date instead.
export type Urgency = "emergency" | "today" | "asap" | "week" | "month" | "flexible";

export type VisitFrequency = "once" | "weekly" | "fortnightly" | "monthly";

export type Visit = { frequency: VisitFrequency; date: string; hours: number };

// open: sent to the business the customer chose, waiting for it to accept
// (or, with no business, for the customer to choose one); booked: accepted
// by the business, with an estimate, and an appointment once one is agreed
// (starts_at); done: the business marked it completed; cancelled.
export type JobStatus = "open" | "booked" | "done" | "cancelled";

// Where a request is, as people see it (jobStage in ./jobs):
// - waiting: sent, waiting for the business (status open);
// - accepted: the business will do it, with an estimated day or days, but no
//   exact time is agreed yet (booked, no starts_at);
// - appointment: the exact time is agreed and entered (booked + starts_at);
// - completed: the business marked it completed (done); the customer then
//   confirms it, or reports a problem;
// - cancelled.
export type JobStage = "waiting" | "accepted" | "appointment" | "completed" | "cancelled";

// The rough time of day of an estimate.
export type EstimatePart = "morning" | "afternoon" | "evening" | "any";

// The business's estimate for an accepted job: a first day, an optional
// last day, and a rough time of day. Never an appointment.
export type Estimate = {
  start: string; // YYYY-MM-DD
  end: string | null; // YYYY-MM-DD, for a range of days
  part: EstimatePart;
  updatedAt: string | null; // when the business last changed it, null if never
};

// The two sides of a booking.
export type Party = "customer" | "business";

// A confirmed appointment: the exact time the customer and the business
// agreed, entered by the business. `move` is a new time one side has asked
// for, waiting for the other side to accept or turn it down.
export type Appointment = {
  startsAt: string;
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
  // The customer's preferred day (YYYY-MM-DD), when they gave one. With
  // timeWindow, their preferred time of day. A wish, not an appointment.
  preferredDate: string | null;
  // Set when the business accepts; null before, and on requests accepted
  // before estimates existed.
  estimate: Estimate | null;
  // Booked and done jobs whose exact time was agreed only.
  appointment: Appointment | null;
  // Done jobs: when the customer confirmed the business's "completed".
  completionConfirmedAt: string | null;
  // Cancelled jobs: who cancelled, and the reason given for a booked one.
  cancelledBy: Party | null;
  cancelReason: string;
  photos: string[];
  createdAt: string;
};

// A message between the customer and the business. `from` says who wrote it.
export type Message = { id: string; from: Party; body: string; createdAt: string };

export type Review = { rating: number; body: string; author: string; createdAt: string };

export type ComplaintReason = "no_show" | "not_finished" | "overcharged" | "poor_work" | "rude_unsafe" | "other";

export type Complaint = {
  number: number;
  reason: ComplaintReason;
  details: string;
  status: "open" | "resolved";
  note: string; // what the LekkerFix team did, once resolved
  createdAt: string;
};

// The business a request is with, as its customer sees it: public details,
// plus its phone number for calling or WhatsApp.
export type JobBusiness = {
  id: string;
  slug: string;
  name: string;
  contactName: string;
  color: string;
  logo: string | null;
  base: string;
  lat: number | null;
  lng: number | null;
  yearsExperience: number | null;
  licence: string;
  insuredFor: string;
  checks: BusinessChecks;
  listed: boolean; // approved and on the site
  phone: string;
};

// What the customer sees on their request's page.
export type CustomerJob = JobSummary & {
  address: string;
  accessNotes: string;
  name: string;
  phone: string;
  email: string; // optional, for news by email
  // The business it was sent to, or is booked with. Null while the customer
  // needs to choose one (the one they chose turned it down or left).
  business: JobBusiness | null;
  // Businesses that turned it down, newest first, with the reason they gave.
  declined: { slug: string; name: string; reason: string }[];
  messages: Message[]; // with the current business, oldest first
  review: Review | null; // the customer's own, once the job is done
  complaint: Complaint | null;
};

// One of a customer's requests, for the list of requests in their account.
export type RequestListItem = {
  id: string;
  number: number;
  service: string; // category slug
  title: string;
  status: JobStatus;
  createdAt: string;
  business: string | null; // the name of the business it's with
  startsAt: string | null; // the confirmed appointment's time
  estimate: Estimate | null; // the business's estimate while accepted
  completionConfirmedAt: string | null;
};

// How a request's page offers to save it to an account:
// - yours: the signed-in customer has it in their account;
// - can-save: a signed-in customer, and the request isn't in any account;
// - guest: nobody signed in, and the request isn't in any account;
// - null: anything else (it's in someone else's account, or a business or
//   admin is signed in).
export type RequestSaveState = "yours" | "can-save" | "guest" | null;

// What a business sees of a request sent to it. Its id is the lead's own,
// never the customer's private link.
export type Lead = JobSummary & {
  km?: number;
  customerFirstName: string;
  // The customer's details, for calling, WhatsApp and finding the place.
  // Null once the request is cancelled.
  contact: { name: string; phone: string; address: string; accessNotes: string } | null;
  messages: Message[]; // oldest first; empty in lists
  lastMessage: { from: Party; at: string } | null; // for "New message" in lists
  review: Pick<Review, "rating" | "body"> | null;
};
