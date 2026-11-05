import "server-only";
import { distanceKm } from "@/lib/places";
import { createSecretClient } from "@/lib/supabase/server";
import { canTakeNewWork } from "./billing/entitlements";
import * as notify from "./notify";
import { photoUrl } from "./photos";
import type { SupabaseClient } from "@supabase/supabase-js";
import { estimateText } from "@/lib/jobs";
import type {
  BookedListing,
  Complaint,
  CustomerJob,
  EstimatePart,
  JobBusiness,
  JobStatus,
  JobSummary,
  Lead,
  Message,
  OwnBusiness,
  Party,
  PriceType,
  RequestListItem,
  Review,
  Urgency,
  VisitFrequency,
} from "@/lib/types";

// A request's id is its private link, with or without a customer account,
// so all of this runs with the secret key and decides here who sees what.
// A customer with an account also has their requests linked to it
// (customer_id), which only this file writes. Businesses know a request by
// its lead_id instead, and never get its id or its customer_id.
//
// A request goes to the one business the customer chose (business_id). It
// accepts it with an estimate (status booked, no starts_at yet) or turns it
// down; the customer then chooses another. The two agree the exact time by
// message or phone, and the business enters it (starts_at): only then is it
// an appointment. Only that business sees the request, and it sees the
// customer's details so the two can talk directly.

const SUMMARY_COLUMNS =
  "id, lead_id, number, category, title, problem, description, listing_id, listing_name, listing_price, listing_price_type, listing_duration, business_id, direct, urgency, time_window, visit_frequency, visit_date, visit_hours, preferred_date, location_label, lat, lng, status, starts_at, hours, estimate_start, estimate_end, estimate_part, estimate_updated_at, move_starts_at, move_by, move_note, cancelled_by, cancel_reason, completion_confirmed_at, created_at";
const PRIVATE_COLUMNS = "address, access_notes, customer_name, customer_phone, customer_email";

type JobRow = {
  id: string;
  lead_id: string;
  number: number;
  category: string;
  title: string;
  problem: string;
  description: string;
  listing_id: string | null;
  listing_name: string | null;
  listing_price: number | null;
  listing_price_type: PriceType | null;
  listing_duration: string | null;
  business_id: string | null;
  direct: boolean;
  urgency: Urgency | null;
  time_window: string;
  visit_frequency: VisitFrequency | null;
  visit_date: string | null;
  visit_hours: number | string | null;
  preferred_date: string | null;
  location_label: string;
  lat: number | null;
  lng: number | null;
  status: JobStatus;
  starts_at: string | null;
  hours: number | string | null;
  estimate_start: string | null;
  estimate_end: string | null;
  estimate_part: EstimatePart | null;
  estimate_updated_at: string | null;
  move_starts_at: string | null;
  move_by: Party | null;
  move_note: string;
  cancelled_by: Party | null;
  cancel_reason: string;
  completion_confirmed_at: string | null;
  created_at: string;
};

type PrivateRow = {
  address: string;
  access_notes: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
};

const JOB_BUSINESS_COLUMNS =
  "id, slug, name, contact_name, color, base_label, lat, lng, years_experience, licence, insured_for, id_checked, background_checked, licence_checked, insurance_checked, status, phone";

type JobBusinessRow = {
  id: string;
  slug: string;
  name: string;
  contact_name: string;
  color: string;
  base_label: string;
  lat: number | null;
  lng: number | null;
  years_experience: number | null;
  licence: string;
  insured_for: string;
  id_checked: boolean;
  background_checked: boolean;
  licence_checked: boolean;
  insurance_checked: boolean;
  status: string;
  phone: string;
};

type MessageRow = { id: string; sender: Party; body: string; created_at: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

function fail(what: string, error: { message: string }): never {
  throw new Error(`${what}: ${error.message}`);
}

function toSummary(row: JobRow, photos: string[] = []): JobSummary {
  const listing: BookedListing | null = row.listing_name
    ? {
        id: row.listing_id,
        name: row.listing_name,
        price: row.listing_price,
        priceType: row.listing_price_type ?? "quote",
        duration: row.listing_duration ?? "",
      }
    : null;
  return {
    id: row.id,
    number: row.number,
    service: row.category,
    title: row.title,
    problem: row.problem,
    description: row.description,
    listing,
    urgency: row.urgency,
    timeWindow: row.time_window,
    visit:
      row.visit_frequency && row.visit_date
        ? { frequency: row.visit_frequency, date: row.visit_date, hours: Number(row.visit_hours ?? 0) }
        : null,
    location:
      row.lat !== null && row.lng !== null
        ? { label: row.location_label, lat: row.lat, lng: row.lng }
        : { label: row.location_label },
    status: row.status,
    preferredDate: row.preferred_date ?? row.visit_date,
    estimate:
      row.status !== "open" && row.estimate_start
        ? {
            start: row.estimate_start,
            end: row.estimate_end,
            part: row.estimate_part ?? "any",
            updatedAt: row.estimate_updated_at,
          }
        : null,
    // Only a time the two agreed and the business entered is an appointment.
    appointment:
      (row.status === "booked" || row.status === "done") && row.starts_at
        ? {
            startsAt: row.starts_at,
            hours: hoursOf(row.hours),
            move:
              row.status === "booked" && row.move_starts_at && row.move_by
                ? { startsAt: row.move_starts_at, by: row.move_by, note: row.move_note }
                : null,
          }
        : null,
    completionConfirmedAt: row.status === "done" ? row.completion_confirmed_at : null,
    cancelledBy: row.status === "cancelled" ? row.cancelled_by : null,
    cancelReason: row.status === "cancelled" ? row.cancel_reason : "",
    photos,
    createdAt: row.created_at,
  };
}

function hoursOf(value: number | string | null) {
  return value === null ? null : Number(value);
}

function toJobBusiness(row: JobBusinessRow, logo: string | null): JobBusiness {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    contactName: row.contact_name,
    color: row.color,
    logo,
    base: row.base_label,
    lat: row.lat,
    lng: row.lng,
    yearsExperience: row.years_experience,
    licence: row.licence,
    insuredFor: row.insured_for,
    checks: {
      id: row.id_checked,
      background: row.background_checked,
      licence: row.licence_checked,
      insurance: row.insurance_checked,
    },
    listed: row.status === "approved",
    phone: row.phone,
  };
}

function toMessage(row: MessageRow): Message {
  return { id: row.id, from: row.sender, body: row.body, createdAt: row.created_at };
}

async function photosOf(jobId: string) {
  const db = createSecretClient();
  const { data, error } = await db.from("job_photos").select("data_url").eq("job_id", jobId).order("position");
  if (error) fail("Couldn't load photos", error);
  return (data as { data_url: string }[]).map((p) => p.data_url);
}

// The messages between a request's customer and one business, oldest first.
async function messagesOf(jobId: string, businessId: string) {
  const db = createSecretClient();
  const { data, error } = await db
    .from("messages")
    .select("id, sender, body, created_at")
    .eq("job_id", jobId)
    .eq("business_id", businessId)
    .order("created_at")
    .limit(500);
  if (error) fail("Couldn't load messages", error);
  return (data as MessageRow[]).map(toMessage);
}

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? "";
}

// --- Creating a request ------------------------------------------------------

export type NewJob = {
  category: string;
  title: string;
  problem: string;
  description: string;
  listing: (BookedListing & { id: string; businessId: string }) | null;
  businessId: string; // the business the customer chose
  urgency: Urgency | null;
  timeWindow: string;
  visit: { frequency: VisitFrequency; date: string; hours: number } | null;
  // The customer's preferred day (YYYY-MM-DD), or null.
  preferredDate: string | null;
  location: { label: string; lat?: number; lng?: number };
  address: string;
  accessNotes: string;
  name: string;
  phone: string;
  email: string;
  photos: string[];
  // The app's key for this request: sending it again returns the first one.
  clientKey: string | null;
  // The signed-in customer's account it is saved to, or null for a guest.
  customerId: string | null;
};

// The request already made with this key, if any.
async function jobWithKey(key: string | null) {
  if (!key) return null;
  const db = createSecretClient();
  const { data, error } = await db.from("jobs").select("id").eq("client_key", key).maybeSingle();
  if (error) fail("Couldn't check for the request", error);
  return (data as { id: string } | null)?.id ?? null;
}

export async function createJob(job: NewJob) {
  const earlier = await jobWithKey(job.clientKey);
  if (earlier) return earlier;
  const db = createSecretClient();
  const { data, error } = await db
    .from("jobs")
    .insert({
      category: job.category,
      title: job.title,
      problem: job.problem,
      description: job.description,
      listing_id: job.listing?.id ?? null,
      listing_name: job.listing?.name ?? null,
      listing_price: job.listing?.price ?? null,
      listing_price_type: job.listing?.priceType ?? null,
      listing_duration: job.listing?.duration ?? null,
      business_id: job.businessId,
      direct: true,
      urgency: job.urgency,
      time_window: job.timeWindow,
      visit_frequency: job.visit?.frequency ?? null,
      visit_date: job.visit?.date ?? null,
      visit_hours: job.visit?.hours ?? null,
      preferred_date: job.preferredDate ?? job.visit?.date ?? null,
      location_label: job.location.label,
      lat: job.location.lat ?? null,
      lng: job.location.lng ?? null,
      address: job.address,
      access_notes: job.accessNotes,
      customer_name: job.name,
      customer_phone: job.phone,
      customer_email: job.email,
      client_key: job.clientKey,
      customer_id: job.customerId,
    })
    .select("id")
    .single();
  if (error) {
    // The same request sent twice at once: the first one counts.
    const first = error.code === "23505" ? await jobWithKey(job.clientKey) : null;
    if (first) return first;
    fail("Couldn't save the request", error);
  }
  const id = (data as { id: string }).id;

  if (job.photos.length) {
    const { error: photoError } = await db
      .from("job_photos")
      .insert(job.photos.map((data_url, position) => ({ job_id: id, position, data_url })));
    // The request matters more than its photos: keep it either way.
    if (photoError) console.error(`Couldn't save photos for request ${id}: ${photoError.message}`);
  }
  notify.newRequest(id);
  return id;
}

// --- Requests in a customer's account -------------------------------------------

// The most request ids saved to an account in one go.
export const MAX_CLAIM = 50;

// Saves requests to a customer's account, by their ids: having a request's
// private link is what allows it. Anything that isn't an id is ignored, and
// so is a request already in an account (theirs or anyone else's), without
// saying it exists. Returns how many were added.
export async function claimJobs(customerId: string, ids: unknown[]) {
  const list = [...new Set(ids.filter(isUuid).map((id) => id.toLowerCase()))].slice(0, MAX_CLAIM);
  if (!list.length) return 0;
  const db = createSecretClient();
  const { data, error } = await db
    .from("jobs")
    .update({ customer_id: customerId })
    .in("id", list)
    .is("customer_id", null)
    .select("id");
  if (error) fail("Couldn't save the requests to the account", error);
  return (data ?? []).length;
}

// The account a request is saved to, or null. Only for choosing what the
// request's own page says; never shown to anyone.
export async function jobCustomerId(id: string) {
  if (!isUuid(id)) return null;
  const db = createSecretClient();
  const { data, error } = await db.from("jobs").select("customer_id").eq("id", id).maybeSingle();
  if (error) fail("Couldn't load the request", error);
  return (data as { customer_id: string | null } | null)?.customer_id ?? null;
}

// A customer's requests, newest first. `db` acts as the customer (cookie or
// token client), so row level security also keeps this to their own.
export async function customerRequests(db: SupabaseClient, customerId: string): Promise<RequestListItem[]> {
  const { data, error } = await db
    .from("jobs")
    .select("id, number, category, title, status, business_id, starts_at, estimate_start, estimate_end, estimate_part, estimate_updated_at, completion_confirmed_at, created_at")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) fail("Couldn't load your requests", error);
  const jobs = data as Pick<
    JobRow,
    | "id"
    | "number"
    | "category"
    | "title"
    | "status"
    | "business_id"
    | "starts_at"
    | "estimate_start"
    | "estimate_end"
    | "estimate_part"
    | "estimate_updated_at"
    | "completion_confirmed_at"
    | "created_at"
  >[];
  if (!jobs.length) return [];

  const ids = [...new Set(jobs.flatMap((j) => (j.business_id ? [j.business_id] : [])))];
  const businesses = ids.length
    ? await createSecretClient().from("businesses").select("id, name").in("id", ids)
    : { data: [] as { id: string; name: string }[], error: null };
  if (businesses.error) fail("Couldn't load businesses", businesses.error);
  const names = new Map((businesses.data as { id: string; name: string }[]).map((b) => [b.id, b.name]));

  return jobs.map((job) => ({
    id: job.id,
    number: job.number,
    service: job.category,
    title: job.title,
    status: job.status,
    createdAt: job.created_at,
    business: (job.business_id && names.get(job.business_id)) || null,
    startsAt: job.status === "booked" ? job.starts_at : null,
    estimate:
      job.status === "booked" && !job.starts_at && job.estimate_start
        ? { start: job.estimate_start, end: job.estimate_end, part: job.estimate_part ?? "any", updatedAt: job.estimate_updated_at }
        : null,
    completionConfirmedAt: job.status === "done" ? job.completion_confirmed_at : null,
  }));
}

// A listing a customer is booking, if it is still on offer.
export async function bookableListing(id: string) {
  if (!isUuid(id)) return null;
  const db = createSecretClient();
  const { data } = await db
    .from("listings")
    .select("id, business_id, category, name, price_type, price, duration, active")
    .eq("id", id)
    .maybeSingle();
  const row = data as {
    id: string;
    business_id: string;
    category: string;
    name: string;
    price_type: PriceType;
    price: number | null;
    duration: string;
    active: boolean;
  } | null;
  if (!row?.active) return null;
  return {
    id: row.id,
    businessId: row.business_id,
    service: row.category,
    name: row.name,
    priceType: row.price_type,
    price: row.price,
    duration: row.duration,
  };
}

function distanceTo(job: Pick<JobRow, "lat" | "lng">, business: Pick<OwnBusiness, "lat" | "lng">) {
  if (job.lat === null || job.lng === null || business.lat === null || business.lng === null) return undefined;
  return Math.round(distanceKm({ lat: job.lat, lng: job.lng }, { lat: business.lat, lng: business.lng }) * 10) / 10;
}

// --- The customer's view -------------------------------------------------------

type ComplaintRow = {
  number: number;
  reason: Complaint["reason"];
  details: string;
  status: Complaint["status"];
  admin_note: string;
  created_at: string;
};

// Without photos (photos: []) when withPhotos is false, for checking for news.
export async function getCustomerJob(id: string, withPhotos = true): Promise<CustomerJob | null> {
  if (!isUuid(id)) return null;
  const db = createSecretClient();
  const { data, error } = await db.from("jobs").select(`${SUMMARY_COLUMNS}, ${PRIVATE_COLUMNS}`).eq("id", id).maybeSingle();
  if (error) fail("Couldn't load the request", error);
  if (!data) return null;
  const row = data as JobRow & PrivateRow;

  const [photos, business, logo, messages, declines, review, complaint] = await Promise.all([
    withPhotos ? photosOf(id) : [],
    row.business_id ? db.from("businesses").select(JOB_BUSINESS_COLUMNS).eq("id", row.business_id).maybeSingle() : null,
    row.business_id
      ? db.from("business_photos").select("id").eq("business_id", row.business_id).eq("kind", "logo").maybeSingle()
      : null,
    row.business_id ? messagesOf(id, row.business_id) : [],
    db.from("lead_declines").select("reason, businesses (slug, name)").eq("job_id", id).order("created_at", { ascending: false }),
    db.from("reviews").select("rating, body, author, created_at").eq("job_id", id).maybeSingle(),
    db.from("complaints").select("number, reason, details, status, admin_note, created_at").eq("job_id", id).maybeSingle(),
  ]);
  if (business?.error) fail("Couldn't load the business", business.error);
  if (declines.error) fail("Couldn't load the request", declines.error);
  if (review.error) fail("Couldn't load the review", review.error);
  if (complaint.error) fail("Couldn't load the complaint", complaint.error);
  const businessRow = (business?.data as JobBusinessRow | null) ?? null;
  const logoId = (logo?.data as { id: string } | null)?.id;
  const reviewRow = review.data as { rating: number; body: string; author: string; created_at: string } | null;
  const complaintRow = complaint.data as ComplaintRow | null;

  return {
    ...toSummary(row, photos),
    address: row.address,
    accessNotes: row.access_notes,
    name: row.customer_name,
    phone: row.customer_phone,
    email: row.customer_email,
    business: businessRow ? toJobBusiness(businessRow, logoId ? photoUrl(logoId) : null) : null,
    declined: (declines.data as unknown as { reason: string; businesses: { slug: string; name: string } | null }[]).flatMap((d) =>
      d.businesses ? [{ slug: d.businesses.slug, name: d.businesses.name, reason: d.reason }] : [],
    ),
    messages,
    review: reviewRow
      ? { rating: reviewRow.rating, body: reviewRow.body, author: reviewRow.author, createdAt: reviewRow.created_at }
      : null,
    complaint: complaintRow
      ? {
          number: complaintRow.number,
          reason: complaintRow.reason,
          details: complaintRow.details,
          status: complaintRow.status,
          note: complaintRow.admin_note,
          createdAt: complaintRow.created_at,
        }
      : null,
  };
}

// Why a customer can't send a request to a business, or null when they can.
export type ChooseProblem = "gone" | "declined" | "closed";

// Sends an open request to another business, which the customer chose
// after the first turned it down (or left), or while still waiting. The
// one it was with no longer sees it. A listing of the new business can be
// booked with it; the old business's listing is dropped.
export async function chooseBusiness(
  jobId: string,
  business: { id: string; services: string[] },
  listing: { id: string; name: string; price: number | null; priceType: PriceType; duration: string } | null,
): Promise<ChooseProblem | null> {
  if (!isUuid(jobId)) return "closed";
  const db = createSecretClient();
  const { data, error } = await db.from("jobs").select("id, category, status, business_id").eq("id", jobId).maybeSingle();
  if (error) fail("Couldn't load the request", error);
  const job = data as Pick<JobRow, "id" | "category" | "status" | "business_id"> | null;
  if (!job || job.status !== "open") return "closed";
  if (!business.services.includes(job.category)) return "gone";
  if (job.business_id === business.id) return null;
  const declined = await db.from("lead_declines").select("job_id").eq("job_id", jobId).eq("business_id", business.id).maybeSingle();
  if (declined.error) fail("Couldn't load the request", declined.error);
  if (declined.data) return "declined";

  const update = await db
    .from("jobs")
    .update({
      business_id: business.id,
      direct: true,
      listing_id: listing?.id ?? null,
      listing_name: listing?.name ?? null,
      listing_price: listing?.price ?? null,
      listing_price_type: listing?.priceType ?? null,
      listing_duration: listing?.duration ?? null,
    })
    .eq("id", jobId)
    .eq("status", "open")
    .select("id");
  if (update.error) fail("Couldn't send the request", update.error);
  if (!(update.data ?? []).length) return "closed";
  if (job.business_id) notify.requestWithdrawn(jobId, job.business_id);
  notify.newRequest(jobId);
  return null;
}

// The customer cancels a request no business has booked yet.
export async function cancelJob(jobId: string) {
  if (!isUuid(jobId)) return false;
  const db = createSecretClient();
  const { data, error } = await db
    .from("jobs")
    .update({ status: "cancelled", cancelled_at: new Date().toISOString(), cancelled_by: "customer" })
    .eq("id", jobId)
    .eq("status", "open")
    .select("id, business_id");
  if (error) fail("Couldn't cancel the request", error);
  const row = (data as { id: string; business_id: string | null }[] | null)?.[0];
  if (!row) return false;
  if (row.business_id) notify.requestWithdrawn(jobId, row.business_id);
  return true;
}

// The customer confirms a job the business marked completed. Reviews open
// after that. Never before the business has marked it: an estimate or an
// appointment passing doesn't complete anything.
export async function customerConfirmDone(jobId: string) {
  if (!isUuid(jobId)) return false;
  const db = createSecretClient();
  const { data, error } = await db
    .from("jobs")
    .update({ completion_confirmed_at: new Date().toISOString() })
    .eq("id", jobId)
    .eq("status", "done")
    .is("completion_confirmed_at", null)
    .select("id");
  if (error) fail("Couldn't update the request", error);
  if (!(data ?? []).length) return false;
  notify.completionConfirmed(jobId);
  return true;
}

// --- Messages ---------------------------------------------------------------------

export const MAX_MESSAGE = 2000;

// Adds a message to the conversation between the request's customer and
// the business it is with. Not once the request is cancelled.
async function addMessage(jobId: string, businessId: string, from: Party, body: string) {
  const db = createSecretClient();
  const { error } = await db.from("messages").insert({ job_id: jobId, business_id: businessId, sender: from, body });
  if (error) fail("Couldn't send the message", error);
  notify.newMessage(jobId, businessId, from);
}

// The customer writes to the business, by the request's private id. False
// when there's no business to write to, or the request is cancelled.
export async function customerSendMessage(jobId: string, body: string) {
  if (!isUuid(jobId)) return false;
  const db = createSecretClient();
  const { data, error } = await db.from("jobs").select("status, business_id").eq("id", jobId).maybeSingle();
  if (error) fail("Couldn't load the request", error);
  const job = data as Pick<JobRow, "status" | "business_id"> | null;
  if (!job?.business_id || job.status === "cancelled") return false;
  await addMessage(jobId, job.business_id, "customer", body);
  return true;
}

export async function businessSendMessage(business: OwnBusiness, leadId: string, body: string) {
  const found = await findLead(business, leadId);
  if (!found?.lead.contact) return false;
  await addMessage(found.jobId, business.id, "business", body);
  return true;
}

// --- Reviews -------------------------------------------------------------------------

// The customer's review of a finished job, new or changed. False unless the
// business marked it completed and the customer confirmed that.
export async function saveReview(jobId: string, rating: number, body: string) {
  if (!isUuid(jobId)) return false;
  const db = createSecretClient();
  const { data, error } = await db
    .from("jobs")
    .select("status, business_id, customer_name, completion_confirmed_at")
    .eq("id", jobId)
    .maybeSingle();
  if (error) fail("Couldn't load the request", error);
  const job = data as { status: JobStatus; business_id: string | null; customer_name: string; completion_confirmed_at: string | null } | null;
  if (!job?.business_id || job.status !== "done" || !job.completion_confirmed_at) return false;
  const saved = await db
    .from("reviews")
    .upsert(
      { job_id: jobId, business_id: job.business_id, rating, body, author: firstName(job.customer_name).slice(0, 80) },
      { onConflict: "job_id" },
    );
  if (saved.error) fail("Couldn't save the review", saved.error);
  return true;
}

// A business's latest reviews that aren't hidden, for its profile.
export async function reviewsOf(businessId: string, limit = 20): Promise<Review[]> {
  if (!isUuid(businessId)) return [];
  const db = createSecretClient();
  const { data, error } = await db
    .from("reviews")
    .select("rating, body, author, created_at")
    .eq("business_id", businessId)
    .eq("hidden", false)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) fail("Couldn't load reviews", error);
  return (data as { rating: number; body: string; author: string; created_at: string }[]).map((r) => ({
    rating: r.rating,
    body: r.body,
    author: r.author,
    createdAt: r.created_at,
  }));
}

// --- The business's view -------------------------------------------------------

function toLead(row: JobRow & PrivateRow, business: OwnBusiness, extra: Pick<Lead, "messages" | "lastMessage" | "review">, photos: string[] = []): Lead {
  const live = row.status !== "cancelled";
  return {
    ...toSummary(row, photos),
    // Never the job's own id: that is the customer's private link.
    id: row.lead_id,
    km: distanceTo(row, business),
    customerFirstName: firstName(row.customer_name),
    contact: live
      ? { name: row.customer_name, phone: row.customer_phone, address: row.address, accessNotes: row.access_notes }
      : null,
    ...extra,
  };
}

export type LeadLists = { open: Lead[]; booked: Lead[]; closed: Lead[] };

// Requests sent to a business: new ones to accept or turn down; the ones it
// accepted (with or without an agreed appointment) and has done; and
// cancelled ones. The screens split `booked` into Accepted and Appointments.
export async function leadsFor(business: OwnBusiness): Promise<LeadLists> {
  const lists: LeadLists = { open: [], booked: [], closed: [] };
  if (business.status !== "approved") return lists;
  const db = createSecretClient();
  const { data, error } = await db
    .from("jobs")
    .select(`${SUMMARY_COLUMNS}, ${PRIVATE_COLUMNS}`)
    .eq("business_id", business.id)
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) fail("Couldn't load requests", error);
  const rows = data as (JobRow & PrivateRow)[];

  // The latest message on each, for "New message".
  const last = new Map<string, Lead["lastMessage"]>();
  if (rows.length) {
    const messages = await db
      .from("messages")
      .select("job_id, sender, created_at")
      .eq("business_id", business.id)
      .in("job_id", rows.map((r) => r.id))
      .order("created_at", { ascending: false })
      .limit(1000);
    if (messages.error) fail("Couldn't load messages", messages.error);
    for (const m of messages.data as { job_id: string; sender: Party; created_at: string }[]) {
      if (!last.has(m.job_id)) last.set(m.job_id, { from: m.sender, at: m.created_at });
    }
  }

  for (const row of rows) {
    const lead = toLead(row, business, { messages: [], lastMessage: last.get(row.id) ?? null, review: null });
    if (row.status === "open") lists.open.push(lead);
    else if (row.status === "cancelled") lists.closed.push(lead);
    else lists.booked.push(lead);
  }
  // Coming up first, soonest first (by appointment, else by estimate);
  // done jobs after them, newest first.
  const newest = (a: Lead, b: Lead) => b.createdAt.localeCompare(a.createdAt);
  const at = (l: Lead) => l.appointment?.startsAt ?? (l.estimate ? `${l.estimate.start}T00:00:00Z` : "9999");
  const soonest = (a: Lead, b: Lead) => at(a).localeCompare(at(b));
  lists.booked.sort(
    (a, b) =>
      Number(a.status === "done") - Number(b.status === "done") ||
      (a.status === "done" ? newest(a, b) : soonest(a, b)),
  );
  lists.closed = lists.closed.slice(0, 50);
  return lists;
}

// One request as a business sees it, by its lead id, with the job's own id
// for the changes below. Null when it isn't sent to them.
async function findLead(business: OwnBusiness, leadId: string, full = false) {
  if (business.status !== "approved" || !isUuid(leadId)) return null;
  const db = createSecretClient();
  const { data, error } = await db
    .from("jobs")
    .select(`${SUMMARY_COLUMNS}, ${PRIVATE_COLUMNS}`)
    .eq("lead_id", leadId)
    .eq("business_id", business.id)
    .maybeSingle();
  if (error) fail("Couldn't load the request", error);
  const row = data as (JobRow & PrivateRow) | null;
  if (!row) return null;
  if (!full) return { jobId: row.id, lead: toLead(row, business, { messages: [], lastMessage: null, review: null }) };
  const [photos, messages, review] = await Promise.all([
    photosOf(row.id),
    messagesOf(row.id, business.id),
    db.from("reviews").select("rating, body").eq("job_id", row.id).eq("hidden", false).maybeSingle(),
  ]);
  if (review.error) fail("Couldn't load the review", review.error);
  const last = messages.at(-1);
  return {
    jobId: row.id,
    lead: toLead(
      row,
      business,
      {
        messages,
        lastMessage: last ? { from: last.from, at: last.createdAt } : null,
        review: (review.data as { rating: number; body: string } | null) ?? null,
      },
      photos,
    ),
  };
}

export async function leadFor(business: OwnBusiness, leadId: string): Promise<Lead | null> {
  return (await findLead(business, leadId, true))?.lead ?? null;
}

// What a business gives when it accepts a job or changes its estimate.
export type EstimateInput = { start: string; end: string | null; part: EstimatePart };

// Saves a message from the business that goes with one of its actions. The
// action's own email carries the news, so no separate message email.
async function quietBusinessMessage(jobId: string, businessId: string, message: string) {
  if (!message) return;
  const db = createSecretClient();
  const sent = await db.from("messages").insert({ job_id: jobId, business_id: businessId, sender: "business", body: message });
  // The change matters more than the message.
  if (sent.error) console.error(`Couldn't save the message with request ${jobId}: ${sent.error.message}`);
}

// The business accepts a request sent to it, with an estimate of when it
// can do the work. That is not an appointment: starts_at stays empty until
// the two agree a time and the business enters it (setAppointment). A
// message to the customer can go with it. False when the request is no
// longer waiting for them, "subscription" when the business's plan isn't
// paid up (once subscriptions are required).
//
// `startsAt` is for app builds from before estimates, which accept with an
// exact time: the job is then accepted and the appointment set at once.
export async function acceptLead(
  business: OwnBusiness,
  leadId: string,
  estimate: EstimateInput,
  message: string,
  appointment: { startsAt: string; hours: number | null } | null = null,
) {
  const found = await findLead(business, leadId);
  if (!found || found.lead.status !== "open") return false;
  // New work needs a paid-up plan once subscriptions are required. Jobs
  // already accepted carry on either way, so customers aren't let down.
  if (!(await canTakeNewWork(business.id))) return "subscription" as const;
  const db = createSecretClient();
  const now = new Date().toISOString();
  const { data, error } = await db
    .from("jobs")
    .update({
      status: "booked",
      booked_at: now,
      estimate_start: estimate.start,
      estimate_end: estimate.end,
      estimate_part: estimate.part,
      estimate_updated_at: null,
      starts_at: appointment?.startsAt ?? null,
      hours: appointment?.hours ?? null,
      move_starts_at: null,
      move_by: null,
      move_note: "",
      reminded_at: null,
    })
    .eq("id", found.jobId)
    .eq("status", "open")
    .eq("business_id", business.id)
    .select("id");
  if (error) fail("Couldn't accept the request", error);
  if (!(data ?? []).length) return false;
  await quietBusinessMessage(found.jobId, business.id, message);
  if (appointment) notify.appointmentSet(found.jobId);
  else notify.accepted(found.jobId);
  return true;
}

// The business changes its estimate for a job it accepted, before an
// appointment is agreed. The customer is told when it really changed.
export async function updateEstimate(business: OwnBusiness, leadId: string, estimate: EstimateInput, message: string) {
  const found = await findLead(business, leadId);
  if (!found || found.lead.status !== "booked" || found.lead.appointment) return false;
  const before = found.lead.estimate;
  const same =
    before && before.start === estimate.start && (before.end ?? null) === (estimate.end ?? null) && before.part === estimate.part;
  const db = createSecretClient();
  const { data, error } = await db
    .from("jobs")
    .update({
      estimate_start: estimate.start,
      estimate_end: estimate.end,
      estimate_part: estimate.part,
      ...(same ? {} : { estimate_updated_at: new Date().toISOString() }),
    })
    .eq("id", found.jobId)
    .eq("status", "booked")
    .is("starts_at", null)
    .eq("business_id", business.id)
    .select("id");
  if (error) fail("Couldn't change the estimate", error);
  if (!(data ?? []).length) return false;
  await quietBusinessMessage(found.jobId, business.id, message);
  if (!same) notify.estimateChanged(found.jobId, before ? estimateText(before) : null);
  else if (message) notify.newMessage(found.jobId, business.id, "business");
  return true;
}

// The business enters the appointment it agreed with the customer (by
// message or phone) for a job it accepted. From then on it's a confirmed
// appointment: calendars, reminders, moving and cancelling work on it.
export async function setAppointment(
  business: OwnBusiness,
  leadId: string,
  startsAt: string,
  hours: number | null,
  message: string,
) {
  const found = await findLead(business, leadId);
  if (!found || found.lead.status !== "booked" || found.lead.appointment) return false;
  const db = createSecretClient();
  const { data, error } = await db
    .from("jobs")
    .update({ starts_at: startsAt, hours, move_starts_at: null, move_by: null, move_note: "", reminded_at: null })
    .eq("id", found.jobId)
    .eq("status", "booked")
    .is("starts_at", null)
    .eq("business_id", business.id)
    .select("id");
  if (error) fail("Couldn't set the appointment", error);
  if (!(data ?? []).length) return false;
  await quietBusinessMessage(found.jobId, business.id, message);
  notify.appointmentSet(found.jobId);
  return true;
}

// The business hands back a job it accepted but can no longer do, before an
// appointment is agreed (after that, it cancels the appointment). The
// request is open again for the customer to choose another business, as
// when a business turns one down, and this business can't be chosen for it
// again.
export async function handBack(business: OwnBusiness, leadId: string, reason: string) {
  const found = await findLead(business, leadId);
  if (!found || found.lead.status !== "booked" || found.lead.appointment) return false;
  const { jobId } = found;
  const db = createSecretClient();
  const { data, error } = await db
    .from("jobs")
    .update({
      status: "open",
      business_id: null,
      direct: true,
      booked_at: null,
      estimate_start: null,
      estimate_end: null,
      estimate_part: null,
      estimate_updated_at: null,
      hours: null,
      move_starts_at: null,
      move_by: null,
      move_note: "",
    })
    .eq("id", jobId)
    .eq("status", "booked")
    .is("starts_at", null)
    .eq("business_id", business.id)
    .select("id");
  if (error) fail("Couldn't hand the job back", error);
  if (!(data ?? []).length) return false;
  const declined = await db.from("lead_declines").upsert({ job_id: jobId, business_id: business.id, reason });
  if (declined.error) fail("Couldn't save why you handed it back", declined.error);
  notify.handedBack(jobId, business.id, reason);
  return true;
}

// The business turns down a request sent to it. The customer is told, with
// the reason, and chooses another business; this one doesn't see it again.
export async function declineLead(business: OwnBusiness, leadId: string, reason: string) {
  const found = await findLead(business, leadId);
  if (!found || found.lead.status !== "open") return false;
  const { jobId } = found;
  const db = createSecretClient();
  const { data, error } = await db
    .from("jobs")
    .update({ business_id: null, direct: true })
    .eq("id", jobId)
    .eq("status", "open")
    .eq("business_id", business.id)
    .select("id");
  if (error) fail("Couldn't update the request", error);
  if (!(data ?? []).length) return false;
  const declined = await db.from("lead_declines").upsert({ job_id: jobId, business_id: business.id, reason });
  if (declined.error) fail("Couldn't save that you turned it down", declined.error);
  notify.declined(jobId, business.id, reason);
  return true;
}

// The business marks the work as completed, once there is an appointment.
// The customer then confirms it (customerConfirmDone) or reports a problem.
export async function markDone(business: OwnBusiness, leadId: string) {
  const found = await findLead(business, leadId);
  if (!found || found.lead.status !== "booked" || !found.lead.appointment) return false;
  const db = createSecretClient();
  const { data, error } = await db
    .from("jobs")
    .update({
      status: "done",
      done_at: new Date().toISOString(),
      completion_confirmed_at: null,
      move_starts_at: null,
      move_by: null,
      move_note: "",
    })
    .eq("id", found.jobId)
    .eq("status", "booked")
    .not("starts_at", "is", null)
    .select("id");
  if (error) fail("Couldn't update the request", error);
  if (!(data ?? []).length) return false;
  notify.jobDone(found.jobId);
  return true;
}

// --- Moving and cancelling a booked appointment -------------------------------------

type BookedRow = { id: string; status: JobStatus; starts_at: string | null; move_starts_at: string | null; move_by: Party | null };

async function bookedJob(jobId: string) {
  if (!isUuid(jobId)) return null;
  const db = createSecretClient();
  const { data, error } = await db
    .from("jobs")
    .select("id, status, starts_at, move_starts_at, move_by")
    .eq("id", jobId)
    .maybeSingle();
  if (error) fail("Couldn't load the request", error);
  const row = data as BookedRow | null;
  return row?.status === "booked" ? row : null;
}

// The booked job's id, when this business is the one booked.
async function myBookedJobId(business: OwnBusiness, leadId: string) {
  const found = await findLead(business, leadId);
  return found?.lead.status === "booked" ? found.jobId : null;
}

// One side asks for a new time for a confirmed appointment. It replaces any
// new time asked before; the confirmed time stays until the other side
// accepts. An accepted job without an appointment has nothing to move.
async function askToMove(jobId: string, by: Party, startsAt: string, note: string) {
  const job = await bookedJob(jobId);
  if (!job?.starts_at) return false;
  const db = createSecretClient();
  const { data, error } = await db
    .from("jobs")
    .update({ move_starts_at: startsAt, move_by: by, move_note: note })
    .eq("id", jobId)
    .eq("status", "booked")
    .not("starts_at", "is", null)
    .select("id");
  if (error) fail("Couldn't ask for the new time", error);
  if (!(data ?? []).length) return false;
  notify.moveAsked(jobId, by);
  return true;
}

export type MoveAnswer = "accepted" | "declined" | "withdrawn";

// The other side accepts the new time, or turns it down; the side that
// asked can take it back. Null when there's no new time waiting, or it has
// changed since (`expected` is the time the answer is about).
async function answerMove(jobId: string, by: Party, accept: boolean, expected?: string) {
  const job = await bookedJob(jobId);
  if (!job?.move_starts_at || !job.move_by) return null;
  if (expected && new Date(expected).getTime() !== new Date(job.move_starts_at).getTime()) return null;
  const answer: MoveAnswer = job.move_by === by ? "withdrawn" : accept ? "accepted" : "declined";
  const db = createSecretClient();
  const cleared = { move_starts_at: null, move_by: null, move_note: "" };
  const { data, error } = await db
    .from("jobs")
    .update(answer === "accepted" ? { ...cleared, starts_at: job.move_starts_at, reminded_at: null } : cleared)
    .eq("id", jobId)
    .eq("status", "booked")
    .eq("move_starts_at", job.move_starts_at)
    .eq("move_by", job.move_by)
    .select("id");
  if (error) fail("Couldn't answer the new time", error);
  if (!(data ?? []).length) return null;
  if (answer !== "withdrawn") notify.moveAnswered(jobId, job.move_by, answer === "accepted");
  return answer;
}

// Cancels an accepted job (the customer) or a confirmed appointment (either
// side), with a reason the other side is told. A business hands back an
// accepted job without an appointment instead (handBack).
async function cancelBooked(jobId: string, by: Party, reason: string) {
  if (!isUuid(jobId)) return false;
  const db = createSecretClient();
  let query = db
    .from("jobs")
    .update({
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
      cancelled_by: by,
      cancel_reason: reason,
      move_starts_at: null,
      move_by: null,
      move_note: "",
    })
    .eq("id", jobId)
    .eq("status", "booked");
  if (by === "business") query = query.not("starts_at", "is", null);
  const { data, error } = await query.select("id");
  if (error) fail("Couldn't cancel the booking", error);
  if (!(data ?? []).length) return false;
  notify.bookingCancelled(jobId, by);
  return true;
}

// The customer's side, by the request's private id.
export const customerMove = (jobId: string, startsAt: string, note: string) => askToMove(jobId, "customer", startsAt, note);
export const customerAnswerMove = (jobId: string, accept: boolean, expected?: string) =>
  answerMove(jobId, "customer", accept, expected);
export const customerCancelBooking = (jobId: string, reason: string) => cancelBooked(jobId, "customer", reason);

// The booked business's side, by the lead's id.
export async function businessMove(business: OwnBusiness, leadId: string, startsAt: string, note: string) {
  const jobId = await myBookedJobId(business, leadId);
  return jobId ? askToMove(jobId, "business", startsAt, note) : false;
}

export async function businessAnswerMove(business: OwnBusiness, leadId: string, accept: boolean, expected?: string) {
  const jobId = await myBookedJobId(business, leadId);
  return jobId ? answerMove(jobId, "business", accept, expected) : null;
}

export async function businessCancelBooking(business: OwnBusiness, leadId: string, reason: string) {
  const jobId = await myBookedJobId(business, leadId);
  return jobId ? cancelBooked(jobId, "business", reason) : false;
}
