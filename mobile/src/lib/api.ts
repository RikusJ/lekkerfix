// The website's JSON API (src/app/api/v1), one typed function per endpoint
// in src/lib/api/contract.ts. Every function throws an ApiError when it
// fails, with a message that can be shown as it is:
//
//   try {
//     const job = await api.getRequest(id);
//   } catch (e) {
//     setError(errorMessage(e));
//     setFieldErrors(fieldErrors(e));
//   }
//
// Account calls send the signed-in account's access token. A 401 from one
// of them signs the phone out (see src/lib/auth.tsx). Sending a request
// sends the token only when someone is signed in, so a customer's request is
// saved to their account; it never signs anyone out.
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import type {
  AcceptInput,
  AppointmentInput,
  EstimateInput,
  HandBackInput,
  ApiError as ApiErrorBody,
  BusinessPageResponse,
  BusinessInput,
  BusinessResponse,
  CancelBookingInput,
  CatalogResponse,
  ChooseBusinessInput,
  ChooseKindInput,
  ClaimRequestsInput,
  ClaimRequestsResponse,
  CreatedRequest,
  CustomerDetailsInput,
  CustomerJobResponse,
  CustomerSignupInput,
  ComplaintInput,
  DeclineInput,
  LeadResponse,
  LeadsResponse,
  SubscriptionResponse,
  ListingActiveInput,
  ListingInput,
  ListingResponse,
  ListingsResponse,
  MeResponse,
  MessageInput,
  MoveAnswerInput,
  MoveInput,
  MoveListingInput,
  MyRequestsResponse,
  Ok,
  PhotoInput,
  PhotosResponse,
  RequestInput,
  ReviewInput,
  SignupInput,
  SignupResult,
} from "@shared/api/contract";
import { API_URL } from "./env";
import { supabase } from "./supabase";

// How long a call may take: 20 seconds, plus a second for every 50 KB it
// sends (a request with photos can be 2 MB, slow to send on a weak
// connection), up to 2 minutes.
const TIMEOUT_MS = 20_000;
const MAX_TIMEOUT_MS = 120_000;
const BYTES_PER_SECOND = 50_000;
// A body this big is mostly photos.
const BIG_BODY = 200_000;

export const OFFLINE_MESSAGE = "You seem to be offline. Check your connection and try again.";
export const TIMEOUT_MESSAGE = "LekkerFix is taking too long to answer. Check your connection and try again.";
export const UPLOAD_TIMEOUT_MESSAGE = "Sending is taking too long. Try again with a better connection, or with fewer photos.";

export class ApiError extends Error {
  // The HTTP status, or 0 when LekkerFix couldn't be reached at all.
  readonly status: number;
  // Per-field messages, keyed by the input's property names.
  readonly fields: Record<string, string>;

  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fields = fields;
  }

  get offline() {
    return this.status === 0;
  }
}

// A message to show for anything a call threw.
export function errorMessage(error: unknown) {
  if (error instanceof ApiError) return error.message;
  return "Something went wrong. Try again in a moment.";
}

// Messages for the form fields, keyed by the input's property names.
export function fieldErrors(error: unknown): Record<string, string> {
  return error instanceof ApiError ? error.fields : {};
}

function fallbackMessage(status: number) {
  if (status === 400) return "Please check the highlighted fields.";
  if (status === 401) return "Please log in again.";
  if (status === 403) return "This account can't do that.";
  if (status === 404) return "We couldn't find that. It may have been removed.";
  if (status === 409) return "That isn't possible any more. Refresh to see the latest.";
  if (status === 413) return "That's too big to send. Try fewer or smaller photos.";
  if (status === 429) return "Too many tries. Wait a minute and try again.";
  if (status === 503) return "LekkerFix isn't set up yet. Try again later.";
  return "Something went wrong on our side. Try again in a moment.";
}

// Called when the API says the session is no longer valid.
let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

async function accessToken() {
  // Refreshes the session first when it has expired.
  const { data, error } = await supabase.auth.getSession();
  if (error && isAuthRetryableFetchError(error)) throw new ApiError(0, OFFLINE_MESSAGE);
  const token = data.session?.access_token;
  if (!token) {
    unauthorizedHandler?.();
    throw new ApiError(401, "Please log in again.");
  }
  return token;
}

// The signed-in account's access token, or null when nobody is signed in
// (or the session can't be refreshed right now).
async function optionalAccessToken() {
  const { data } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
  return data.session?.access_token ?? null;
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  // true: send the signed-in account's access token (401 without one).
  // "optional": send it only when someone is signed in.
  auth?: boolean | "optional";
};

async function request<T>(path: string, { method = "GET", body, auth = false }: Options = {}): Promise<T> {
  if (!API_URL) throw new ApiError(0, "The app isn't set up yet: EXPO_PUBLIC_API_URL is missing.");
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = auth === "optional" ? await optionalAccessToken() : auth ? await accessToken() : null;
  if (token) headers.Authorization = `Bearer ${token}`;
  const payload = body === undefined ? undefined : JSON.stringify(body);
  const size = payload?.length ?? 0;

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(
    () => {
      timedOut = true;
      controller.abort();
    },
    Math.min(TIMEOUT_MS + (size / BYTES_PER_SECOND) * 1000, MAX_TIMEOUT_MS),
  );

  let res: Response;
  let data: unknown = null;
  try {
    res = await fetch(`${API_URL}/api/v1${path}`, {
      method,
      headers,
      body: payload,
      signal: controller.signal,
    });
    const text = await res.text();
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        // Not JSON, such as a proxy's error page: the status says enough.
      }
    }
  } catch {
    throw new ApiError(0, !timedOut ? OFFLINE_MESSAGE : size > BIG_BODY ? UPLOAD_TIMEOUT_MESSAGE : TIMEOUT_MESSAGE);
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    const err = (data ?? {}) as Partial<ApiErrorBody>;
    if (res.status === 401 && auth === true) unauthorizedHandler?.();
    const message = typeof err.error === "string" && err.error ? err.error : fallbackMessage(res.status);
    throw new ApiError(res.status, message, err.fields ?? {});
  }
  if (data === null) throw new ApiError(res.status, fallbackMessage(500));
  return data as T;
}

const id = (value: string) => encodeURIComponent(value);

export const api = {
  // --- Public ------------------------------------------------------------------

  getCatalog: () => request<CatalogResponse>("/catalog"),
  // A business's latest reviews, for its page.
  getBusinessPage: (slug: string) => request<BusinessPageResponse>(`/businesses/${id(slug)}`),

  // --- Customer requests (no account needed; the id is the private link) -------

  // 201 with the new request's id. Keep it with addMyRequest(). Send the
  // same input.key again when trying again, so a request that arrived but
  // whose answer was lost isn't made twice. A signed-in customer's request
  // is saved to their account too.
  createRequest: (input: RequestInput) =>
    request<CreatedRequest>("/requests", { method: "POST", body: input, auth: "optional" }),
  // photos: false leaves out the photos (photos: []), for checking for news.
  getRequest: (requestId: string, { photos = true } = {}) =>
    request<CustomerJobResponse>(`/requests/${id(requestId)}${photos ? "" : "?photos=0"}`),
  // 409 when it can't be cancelled any more.
  cancelRequest: (requestId: string) => request<CustomerJobResponse>(`/requests/${id(requestId)}/cancel`, { method: "POST" }),
  // Sends an open request to another business (by slug), with one of its
  // listings if chosen. 400 when that business can't take it.
  chooseBusiness: (requestId: string, business: string, listing?: string) =>
    request<CustomerJobResponse>(`/requests/${id(requestId)}/choose`, {
      method: "POST",
      body: { business, listing } satisfies ChooseBusinessInput,
    }),
  sendMessage: (requestId: string, body: string) =>
    request<CustomerJobResponse>(`/requests/${id(requestId)}/messages`, {
      method: "POST",
      body: { body } satisfies MessageInput,
    }),
  // The customer says the job is finished (409 before its time).
  // Confirms that a job the business marked completed is done; reviews open
  // after that. 409 until the business has marked it completed.
  confirmDone: (requestId: string) => request<CustomerJobResponse>(`/requests/${id(requestId)}/done`, { method: "POST" }),
  saveReview: (requestId: string, input: ReviewInput) =>
    request<CustomerJobResponse>(`/requests/${id(requestId)}/review`, { method: "POST", body: input }),
  logComplaint: (requestId: string, input: ComplaintInput) =>
    request<CustomerJobResponse>(`/requests/${id(requestId)}/complaint`, { method: "POST", body: input }),
  // A booked appointment: ask the business for a new time, answer theirs
  // (or take back your own with accept: false), or cancel with a reason.
  askNewTime: (requestId: string, input: MoveInput) =>
    request<CustomerJobResponse>(`/requests/${id(requestId)}/move`, { method: "POST", body: input }),
  answerNewTime: (requestId: string, input: MoveAnswerInput) =>
    request<CustomerJobResponse>(`/requests/${id(requestId)}/move/answer`, { method: "POST", body: input }),
  cancelBooking: (requestId: string, reason: string) =>
    request<CustomerJobResponse>(`/requests/${id(requestId)}/cancel-booking`, {
      method: "POST",
      body: { reason } satisfies CancelBookingInput,
    }),

  // --- Accounts ------------------------------------------------------------------

  // Creates the login and the (pending) business. When `session` comes back,
  // pass it to useAuth().setSessionFromTokens(); when it is null, the email
  // needs confirming first.
  signUp: (input: SignupInput) => request<SignupResult>("/signup", { method: "POST", body: input }),
  // Creates a customer account; `claim` saves the phone's requests to it.
  // Use useAuth().signUpCustomer(), which sends the phone's requests and
  // signs in when it can.
  signUpCustomer: (input: CustomerSignupInput) =>
    request<SignupResult>("/signup/customer", { method: "POST", body: input }),
  getMe: () => request<MeResponse>("/me", { auth: true }),
  // A new Google login says once whether it's a customer or a business
  // (403 once chosen). `claim` saves the phone's requests to a customer.
  chooseKind: (kind: ChooseKindInput["kind"], claim?: string[]) =>
    request<MeResponse>("/me/kind", { method: "POST", body: { kind, claim }, auth: true }),
  // A customer's saved details; fields left out keep their values (403 for
  // businesses). Call useAuth().refreshAccount() afterwards.
  updateMe: (input: CustomerDetailsInput) => request<MeResponse>("/me", { method: "PATCH", body: input, auth: true }),
  // Deletes the login with its business, services and photos (403 for admins).
  // A customer's requests stay, without the account. Use
  // useAuth().deleteAccount(), which also signs the phone out.
  deleteMe: () => request<Ok>("/me", { method: "DELETE", auth: true }),

  // --- The signed-in customer ------------------------------------------------------

  // The requests saved to the account, newest first (403 for businesses).
  // syncAccountRequests() in src/lib/my-requests.ts also saves the phone's.
  getAccountRequests: () => request<MyRequestsResponse>("/me/requests", { auth: true }),
  // Saves requests to the account by their ids (at most 50), and answers
  // with the account's list. Ones already in an account are skipped.
  claimRequests: (ids: string[]) =>
    request<ClaimRequestsResponse>("/me/requests/claim", {
      method: "POST",
      body: { ids } satisfies ClaimRequestsInput,
      auth: true,
    }),

  // --- The signed-in business ----------------------------------------------------

  // For an account with no business yet (409 if it has one).
  createBusiness: (input: BusinessInput) =>
    request<BusinessResponse>("/business", { method: "POST", body: input, auth: true }),
  updateBusiness: (input: BusinessInput) =>
    request<BusinessResponse>("/business", { method: "PATCH", body: input, auth: true }),

  getListings: () => request<ListingsResponse>("/business/listings", { auth: true }),
  createListing: (input: ListingInput) =>
    request<ListingResponse>("/business/listings", { method: "POST", body: input, auth: true }),
  updateListing: (listingId: string, input: ListingInput) =>
    request<ListingResponse>(`/business/listings/${id(listingId)}`, { method: "PUT", body: input, auth: true }),
  setListingActive: (listingId: string, active: boolean) =>
    request<ListingResponse>(`/business/listings/${id(listingId)}`, {
      method: "PATCH",
      body: { active } satisfies ListingActiveInput,
      auth: true,
    }),
  moveListing: (listingId: string, direction: MoveListingInput["direction"]) =>
    request<ListingsResponse>(`/business/listings/${id(listingId)}/move`, {
      method: "POST",
      body: { direction } satisfies MoveListingInput,
      auth: true,
    }),
  deleteListing: (listingId: string) =>
    request<Ok>(`/business/listings/${id(listingId)}`, { method: "DELETE", auth: true }),

  // Empty lists until the business is approved.
  getLeads: () => request<LeadsResponse>("/business/leads", { auth: true }),
  // The business's LekkerFix plan, read-only. The app never sells plans or
  // points to where they're sold (Apple's and Google's payment rules).
  getSubscription: () => request<SubscriptionResponse>("/business/subscription", { auth: true }),
  getLead: (leadId: string) => request<LeadResponse>(`/business/leads/${id(leadId)}`, { auth: true }),
  // Accepts a request with an estimate of when the business can do it. Not
  // an appointment: that is agreed afterwards and set with setAppointment.
  acceptLead: (leadId: string, input: AcceptInput) =>
    request<LeadResponse>(`/business/leads/${id(leadId)}/accept`, { method: "POST", body: input, auth: true }),
  // While accepted, before an appointment: change the estimate, set the
  // appointment agreed with the customer, or hand the job back.
  updateEstimate: (leadId: string, input: EstimateInput) =>
    request<LeadResponse>(`/business/leads/${id(leadId)}/estimate`, { method: "POST", body: input, auth: true }),
  setAppointment: (leadId: string, input: AppointmentInput) =>
    request<LeadResponse>(`/business/leads/${id(leadId)}/appointment`, { method: "POST", body: input, auth: true }),
  handBackLead: (leadId: string, input: HandBackInput) =>
    request<Ok>(`/business/leads/${id(leadId)}/hand-back`, { method: "POST", body: input, auth: true }),
  sendLeadMessage: (leadId: string, body: string) =>
    request<LeadResponse>(`/business/leads/${id(leadId)}/messages`, {
      method: "POST",
      body: { body } satisfies MessageInput,
      auth: true,
    }),
  // Only for the booked business.
  markLeadDone: (leadId: string) =>
    request<LeadResponse>(`/business/leads/${id(leadId)}/done`, { method: "POST", auth: true }),
  // Turns down a request; the customer sees the reason and chooses another.
  declineLead: (leadId: string, reason = "") =>
    request<Ok>(`/business/leads/${id(leadId)}/decline`, {
      method: "POST",
      body: { reason } satisfies DeclineInput,
      auth: true,
    }),
  // Only for the booked business: ask for a new time, answer the customer's
  // (or take back your own with accept: false), or cancel with a reason.
  askLeadNewTime: (leadId: string, input: MoveInput) =>
    request<LeadResponse>(`/business/leads/${id(leadId)}/move`, { method: "POST", body: input, auth: true }),
  answerLeadNewTime: (leadId: string, input: MoveAnswerInput) =>
    request<LeadResponse>(`/business/leads/${id(leadId)}/move/answer`, { method: "POST", body: input, auth: true }),
  cancelLeadBooking: (leadId: string, reason: string) =>
    request<LeadResponse>(`/business/leads/${id(leadId)}/cancel`, {
      method: "POST",
      body: { reason } satisfies CancelBookingInput,
      auth: true,
    }),

  // Logo, cover photo and photos of their work.
  getPhotos: () => request<PhotosResponse>("/business/photos", { auth: true }),
  addPhoto: (input: PhotoInput) =>
    request<PhotosResponse>("/business/photos", { method: "POST", body: input, auth: true }),
  deletePhoto: (photoId: string) =>
    request<PhotosResponse>(`/business/photos/${id(photoId)}`, { method: "DELETE", auth: true }),
};

// Photo addresses from the API are paths on the website (/photos/<id>).
export function photoUri(path: string | null | undefined) {
  if (!path) return undefined;
  return /^https?:|^data:/.test(path) ? path : `${API_URL}${path}`;
}
