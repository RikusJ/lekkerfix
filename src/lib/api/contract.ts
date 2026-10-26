// The JSON API the Android app uses (src/app/api/v1). Shared by the website
// and the app (mobile/), so only types live here.
//
// - Every response is JSON. Errors come back with a 4xx or 5xx status and an
//   ApiError body: 400 for invalid input, 401 when the app must log in
//   (again), 403 when the account may not do this, 404 when it doesn't exist
//   or isn't theirs, 409 when it is no longer possible (a request closed, a
//   quote already answered), 503 when Supabase isn't set up yet.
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
  Catalog,
  CustomerJob,
  Lead,
  OwnBusiness,
  OwnListing,
  PriceType,
  QuoteType,
  RequestListItem,
} from "../types";

export type ApiError = {
  error: string;
  // Per-field messages, keyed by the input's property names.
  fields?: Record<string, string>;
};

export type Ok = { ok: true };

// --- Public --------------------------------------------------------------------

// GET /api/v1/catalog -> Catalog
export type CatalogResponse = Catalog;

// --- Customer requests (no account needed; the id is the private link) -----------

// POST /api/v1/requests -> 201 CreatedRequest (429 after too many)
//   Send `Authorization: Bearer <token>` of a signed-in customer to save the
//   request to their account too. Without one, or with an expired one or a
//   business's, it is sent as a guest, as before.
export type RequestInput = {
  service: string; // category slug
  listing?: string; // listing id, when booking a listed service
  pro?: string; // business slug, when asking one business
  problem: string; // one of the service's problems, or ""
  description: string;
  photos: string[]; // data:image/jpeg;base64,... each under 400,000 characters, at most 6
  urgency?: string; // callout and quote services
  timeWindow?: string; // callout and quote services, not for emergencies
  visit?: { frequency: string; date: string; hours: number }; // visit services; date is YYYY-MM-DD
  location: { label: string; lat?: number; lng?: number };
  address: string;
  accessNotes: string;
  name: string;
  phone: string;
  // Optional: a new random uuid for each request. Sending again with the
  // same key (after a lost answer) returns the first request's id instead
  // of making a second one.
  key?: string;
};
export type CreatedRequest = { id: string };

// GET /api/v1/requests/:id -> CustomerJob
//   ?photos=0 leaves out the photos (photos: []), for checking for news.
// POST /api/v1/requests/:id/accept { quoteId } -> CustomerJob (409 when it can't be accepted any more)
// POST /api/v1/requests/:id/cancel -> CustomerJob (409 when it can't be cancelled any more)
// POST /api/v1/requests/:id/ask-everyone -> CustomerJob (409 when no longer open)
//   Accepting a quote books the day and time on it (job.appointment). Once
//   booked:
// POST /api/v1/requests/:id/move MoveInput -> CustomerJob (asks the business for a new time; 409 when not booked)
// POST /api/v1/requests/:id/move/answer MoveAnswerInput -> CustomerJob
//   Answers the business's new time, or takes back the customer's own ask
//   (409 when there is no new time waiting, or it has changed).
// POST /api/v1/requests/:id/cancel-booking CancelBookingInput -> CustomerJob (409 when not booked)
export type CustomerJobResponse = CustomerJob;
export type AcceptQuoteInput = { quoteId: string };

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
// Deletes the login with its business, services and quotes. A customer's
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

// GET /api/v1/business/leads -> LeadsResponse (empty lists until approved)
// GET /api/v1/business/leads/:id -> LeadResponse
// POST /api/v1/business/leads/:id/quote QuoteInput -> LeadResponse (sends or updates the quote)
// POST /api/v1/business/leads/:id/withdraw -> LeadResponse
// POST /api/v1/business/leads/:id/done -> LeadResponse (only the booked business)
// POST /api/v1/business/leads/:id/decline -> Ok
//   Turns down a request asked of this business directly (lead.direct). It
//   then goes to the other businesses nearby, and no longer shows here.
// POST /api/v1/business/leads/:id/move MoveInput -> LeadResponse (only the booked business)
// POST /api/v1/business/leads/:id/move/answer MoveAnswerInput -> LeadResponse (only the booked business)
// POST /api/v1/business/leads/:id/cancel CancelBookingInput -> LeadResponse (only the booked business)
export type LeadsResponse = { open: Lead[]; quoted: Lead[]; booked: Lead[]; closed: Lead[] };
export type LeadResponse = { lead: Lead };
export type QuoteInput = {
  priceType: QuoteType;
  price: number; // whole rand; 0 only for a free call-out
  priceMax?: number | null; // top of the range, for "estimate"
  message?: string;
  date: string; // the day they can come, YYYY-MM-DD in the launch city
  time: string; // the time they can start, HH:MM
  hours?: number | null; // roughly how long: 1, 2, 3, 4, 6 or 8
  available?: string; // a note about timing, optional
};
