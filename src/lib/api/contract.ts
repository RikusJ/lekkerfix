// The JSON API the Android app uses (src/app/api/v1). Shared by the website
// and the app (mobile/), so only types live here.
//
// - Every response is JSON. Errors come back with a 4xx or 5xx status and an
//   ApiError body: 400 for invalid input, 401 when the app must log in
//   (again), 403 when the account may not do this, 404 when it doesn't exist
//   or isn't theirs, 409 when it is no longer possible (a request closed or
//   already accepted), 503 when Supabase isn't set up yet.
// - Signed-in endpoints need `Authorization: Bearer <Supabase access token>`.
//   The app signs in with supabase-js and the publishable key, and sends its
//   current access token. Business endpoints answer 403 for a customer
//   account, customer endpoints (/me/requests, PATCH /me) for a business or
//   admin account.
// - Customer accounts are optional: a request's id is its private link, the
//   same as /jobs/[id] on the website, whether or not it is saved to an
//   account. The app keeps the ids of requests made on the phone.
//   Businesses see a request as a Lead with an id of its own.
// - Sending a request or signing up too often answers 429.

import type {
  Account,
  AccountKind,
  Catalog,
  CustomerJob,
  Lead,
  OwnBusiness,
  OwnListing,
  PriceType,
  RequestListItem,
  Review,
} from "../types";
import type { SubscriptionSummary } from "../subscriptions";

export type ApiError = {
  error: string;
  // Per-field messages, keyed by the input's property names.
  fields?: Record<string, string>;
};

export type Ok = { ok: true };

// --- Public --------------------------------------------------------------------

// GET /api/v1/catalog -> Catalog
//   Photo addresses in it (business.logo, cover, photos) are paths on the
//   website, such as /photos/<id>: put the website's address in front.
export type CatalogResponse = Catalog;

// GET /api/v1/businesses/:slug -> BusinessPageResponse (404 when not listed)
// What a business's page shows beyond the catalog: its latest reviews.
export type BusinessPageResponse = { reviews: Review[] };

// --- Customer requests (no account needed; the id is the private link) -----------

// A request goes to the one business the customer chose (pro, or the
// business of the listing). That business accepts it with an estimate
// (job.estimate; status booked, job.appointment null) or turns it down; the
// customer then chooses another. The two agree the exact time by message or
// phone and the business enters it: only then is there a job.appointment.
// The business marks it completed (status done); the customer confirms
// that (job.completionConfirmedAt), which opens the review.
// There are no quotes: prices come from the business's listings, and the
// two agree the rest directly (phone, WhatsApp or messages).
//
// POST /api/v1/requests -> 201 CreatedRequest (429 after too many)
//   Send `Authorization: Bearer <token>` of a signed-in customer to save the
//   request to their account too. Without one, or with an expired one or a
//   business's, it is sent as a guest, as before.
export type RequestInput = {
  service: string; // category slug
  listing?: string; // listing id, when booking a listed service
  pro?: string; // the chosen business's slug; needed unless `listing` is given
  problem: string; // one of the service's problems, or ""
  description: string;
  photos: string[]; // data:image/jpeg;base64,... each under 400,000 characters, at most 6
  urgency?: string; // callout and quote services
  timeWindow?: string; // callout and quote services, not for emergencies
  // The customer's preferred day, YYYY-MM-DD (callout and quote services;
  // visits send visit.date). A wish, not an appointment. Optional.
  preferredDate?: string;
  visit?: { frequency: string; date: string; hours: number }; // visit services; date is YYYY-MM-DD
  location: { label: string; lat?: number; lng?: number };
  address: string;
  accessNotes: string;
  name: string;
  phone: string;
  email?: string; // optional, for news about the request by email
  // Optional: a new random uuid for each request. Sending again with the
  // same key (after a lost answer) returns the first request's id instead
  // of making a second one.
  key?: string;
};
export type CreatedRequest = { id: string };

// GET /api/v1/requests/:id -> CustomerJob
//   ?photos=0 leaves out the photos (photos: []), for checking for news.
// POST /api/v1/requests/:id/choose ChooseBusinessInput -> CustomerJob
//   Sends an open request to another business (job.business is null after
//   one turned it down). 400 when that business doesn't offer the service
//   or turned this request down; 409 when the request is no longer open.
// POST /api/v1/requests/:id/cancel -> CustomerJob (409 once accepted: use cancel-booking)
// POST /api/v1/requests/:id/messages MessageInput -> CustomerJob (409 with no business, or once cancelled)
// POST /api/v1/requests/:id/cancel-booking CancelBookingInput -> CustomerJob
//   Cancels an accepted job or a confirmed appointment (409 otherwise).
//   Once there is an appointment (job.appointment):
// POST /api/v1/requests/:id/move MoveInput -> CustomerJob (asks the business for a new time; 409 without an appointment)
// POST /api/v1/requests/:id/move/answer MoveAnswerInput -> CustomerJob
//   Answers the business's new time, or takes back the customer's own ask
//   (409 when there is no new time waiting, or it has changed).
//   Once the business marked it completed (status done):
// POST /api/v1/requests/:id/done -> CustomerJob (the customer confirms it's done; 409 before the business marked it, or once confirmed)
// POST /api/v1/requests/:id/review ReviewInput -> CustomerJob (409 until confirmed done; again to change it)
//   A problem instead: the complaint below.
// POST /api/v1/requests/:id/complaint ComplaintInput -> CustomerJob
//   To the LekkerFix team, about the business. One per request (409 after
//   that, or with no business).
export type CustomerJobResponse = CustomerJob;
export type ChooseBusinessInput = { business: string; listing?: string }; // business slug; a listing of theirs
export type MessageInput = { body: string }; // 1 to 2000 characters
export type ReviewInput = { rating: number; body?: string }; // rating 1 to 5; body up to 1000 characters
export type ComplaintInput = {
  reason: string; // a ComplaintReason (src/lib/complaints.ts)
  details: string; // 10 to 2000 characters
  photos?: string[]; // like a request's, at most 4
};

// A new time for a booked appointment, in the launch city's time.
export type MoveInput = {
  date: string; // YYYY-MM-DD
  time: string; // HH:MM, 24-hour
  note?: string; // why, up to 300 characters
};
// accept: true takes the new time, false keeps the old one. The side that
// asked sends accept: false to take its ask back. startsAt is the new time
// being answered (appointment.move.startsAt), so an answer never lands on a
// newer ask.
export type MoveAnswerInput = { accept: boolean; startsAt?: string };
export type CancelBookingInput = { reason: string }; // 3 to 300 characters

// --- Accounts --------------------------------------------------------------------

// A business's details, as typed in the sign-up and profile forms.
export type BusinessInput = {
  name: string;
  contactName: string;
  phone: string;
  email?: string; // public contact email; optional
  service: string; // main category slug
  bio?: string;
  baseLabel: string; // suburb or address they work from
  baseLat?: number | null; // from a picked suggestion; found from the label when missing
  baseLng?: number | null;
  // Street address customers can visit (a shop or workshop), shown on the
  // business's page; optional, up to 200 characters. "" removes it.
  address?: string;
  radiusKm?: number | null; // 1 to 300, default 20
  yearsExperience?: number | null;
  languages?: string[];
  licence?: string;
  insuredFor?: string;
  emergency?: boolean;
};

// POST /api/v1/signup -> 201 SignupResult (409 when the email has an account, 429 after too many)
// Creates the login and the (pending) business together, like /signup/business.
export type SignupInput = BusinessInput & { email: string; password: string };

// POST /api/v1/signup/customer -> 201 SignupResult (400 fields, 409 when the email has an account, 429 after too many)
// Creates a customer account, like /signup/customer. The sign-up limit is
// shared with businesses.
export type CustomerSignupInput = {
  name: string;
  phone: string;
  email: string;
  password: string;
  // Ids of requests made on this phone, saved to the new account (even
  // before the email is confirmed). At most 50 (400 otherwise); anything
  // that isn't a request id is ignored.
  claim?: string[];
};
export type SignupResult = {
  email: string;
  // Present when the account can be used straight away; null when Supabase
  // first wants the email confirmed (the link opens the website).
  session: { accessToken: string; refreshToken: string } | null;
};

// GET /api/v1/me -> MeResponse
// account.kind is "customer" or "business" (admins too); account.customer
// holds a customer's saved details, null for everyone else.
export type MeResponse = { account: Account };

// Signing in with Google: sign in with supabase-js
// (signInWithOAuth({ provider: "google" })), which makes the login the
// first time. Such a login hasn't chosen a kind yet (account.chooseKind):
// POST /api/v1/me/kind ChooseKindInput -> MeResponse (403 once chosen)
export type ChooseKindInput = { kind: AccountKind };

// PATCH /api/v1/me CustomerDetailsInput -> MeResponse (customer accounts only; 403 otherwise)
// Changes a customer's saved details, like /account. Fields left out keep
// their values; an empty address or locationLabel clears it. A place sent
// without coordinates is looked up from its name.
export type CustomerDetailsInput = {
  name?: string;
  phone?: string;
  address?: string;
  locationLabel?: string;
  locationLat?: number | null;
  locationLng?: number | null;
};

// DELETE /api/v1/me -> Ok
// Deletes the login with its business, services and photos. A customer's
// requests stay without an account, still opened by their ids; the ones not
// booked yet are cancelled. Admin accounts can't be deleted this way (403).

// --- The signed-in customer ------------------------------------------------------

// GET /api/v1/me/requests -> MyRequestsResponse (403 for business and admin accounts)
// The requests saved to the account, newest first (at most 100).
export type MyRequestsResponse = { requests: RequestListItem[] };

// POST /api/v1/me/requests/claim ClaimRequestsInput -> ClaimRequestsResponse (403 for business and admin accounts)
// Saves requests the customer has the ids of to their account, and answers
// with the account's list. Ones already in an account, or that don't exist,
// are skipped without saying so. At most 50 ids (400 otherwise).
export type ClaimRequestsInput = { ids: string[] };
export type ClaimRequestsResponse = MyRequestsResponse & { added: number };

// --- The signed-in business ----------------------------------------------------

// GET /api/v1/business/subscription -> SubscriptionResponse
//   The business's LekkerFix plan, read-only. The app never sells or links
//   to plans (Apple's and Google's payment rules): businesses choose, pay,
//   change and cancel on the website. `entitled` says whether the paid
//   features work now (listing, accepting new requests); `required` whether
//   a plan is needed at all yet. Accepting a request answers 403 when the
//   plan isn't paid up and plans are required.
export type SubscriptionResponse = {
  subscription: SubscriptionSummary | null;
  activePeople: number; // the owner included
  entitled: boolean;
  required: boolean;
};

// POST /api/v1/business BusinessInput -> 201 BusinessResponse (for an account that has no business yet; 409 if it has one)
// PATCH /api/v1/business BusinessInput -> BusinessResponse
export type BusinessResponse = { business: OwnBusiness };

export type ListingInput = {
  service: string; // category slug
  name: string;
  description?: string;
  priceType: PriceType;
  price?: number | null; // whole rand; required unless priceType is "quote"
  duration?: string;
  active?: boolean; // shown on the site; default true
};

// GET /api/v1/business/listings -> ListingsResponse
// POST /api/v1/business/listings ListingInput -> 201 ListingResponse
// PUT /api/v1/business/listings/:id ListingInput -> ListingResponse
// PATCH /api/v1/business/listings/:id { active } -> ListingResponse
// POST /api/v1/business/listings/:id/move { direction } -> ListingsResponse
// DELETE /api/v1/business/listings/:id -> Ok
export type ListingsResponse = { listings: OwnListing[]; max: number };
export type ListingResponse = { listing: OwnListing };
export type ListingActiveInput = { active: boolean };
export type MoveListingInput = { direction: "up" | "down" };

// GET /api/v1/business/photos -> PhotosResponse
// POST /api/v1/business/photos PhotoInput -> 201 PhotosResponse (409 with 12 work photos already)
//   A new logo or cover replaces the old one.
// DELETE /api/v1/business/photos/:id -> PhotosResponse
export type BusinessPhoto = { id: string; url: string }; // url: a path on the website, like the catalog's
export type PhotosResponse = { logo: BusinessPhoto | null; cover: BusinessPhoto | null; work: BusinessPhoto[]; maxWork: number };
export type PhotoInput = {
  kind: "logo" | "cover" | "work";
  photo: string; // data:image/jpeg;base64,... under 600,000 characters
};

// GET /api/v1/business/leads -> LeadsResponse (empty lists until approved)
//   open: waiting for this business to accept or turn down; booked:
//   accepted (lead.appointment null), appointments, and done; closed:
//   cancelled.
// GET /api/v1/business/leads/:id -> LeadResponse (with lead.messages)
// POST /api/v1/business/leads/:id/accept AcceptInput -> LeadResponse (accepts it with an estimate; 409 when no longer waiting)
// POST /api/v1/business/leads/:id/decline DeclineInput -> Ok
//   The customer is told and chooses another business; it no longer shows here.
// POST /api/v1/business/leads/:id/messages MessageInput -> LeadResponse (409 once cancelled)
//   Accepted, no appointment yet:
// POST /api/v1/business/leads/:id/estimate EstimateInput -> LeadResponse (409 once there is an appointment)
// POST /api/v1/business/leads/:id/appointment AppointmentInput -> LeadResponse
//   The time agreed with the customer: it becomes a confirmed appointment.
// POST /api/v1/business/leads/:id/hand-back HandBackInput -> Ok
//   The business can't do it after all; the customer chooses another
//   business and it no longer shows here (409 once there is an appointment).
//   With an appointment:
// POST /api/v1/business/leads/:id/done -> LeadResponse (marks it completed; the customer then confirms)
// POST /api/v1/business/leads/:id/move MoveInput -> LeadResponse
// POST /api/v1/business/leads/:id/move/answer MoveAnswerInput -> LeadResponse
// POST /api/v1/business/leads/:id/cancel CancelBookingInput -> LeadResponse
export type LeadsResponse = { open: Lead[]; booked: Lead[]; closed: Lead[] };
export type LeadResponse = { lead: Lead };
// An estimate of when the business can do the work. Not an appointment.
export type EstimateInput = {
  start: string; // first day, YYYY-MM-DD in the launch city, today or later
  end?: string | null; // last day for a range of days, after `start`
  part: string; // "morning", "afternoon", "evening" or "any"
  message?: string; // to the customer, up to 2000 characters
};
// Accepting takes an estimate. App builds from before estimates send
// date + time instead: the job is then accepted with that day as the
// estimate and the time as its appointment.
export type AcceptInput = Partial<EstimateInput> & {
  date?: string;
  time?: string;
  hours?: number | null; // with date + time: roughly how long, 1, 2, 3, 4, 6 or 8
  message?: string;
};
// The appointment agreed with the customer, in the launch city's time.
export type AppointmentInput = {
  date: string; // YYYY-MM-DD
  time: string; // HH:MM, 24-hour
  hours?: number | null; // roughly how long: 1, 2, 3, 4, 6 or 8
  message?: string;
};
export type HandBackInput = {
  reason: string; // "dates", "area", "work" or "other" (src/lib/jobs.ts handBackReasons)
  details?: string; // needed for "other", up to 250 characters
};
export type DeclineInput = { reason?: string }; // up to 300 characters, shown to the customer
