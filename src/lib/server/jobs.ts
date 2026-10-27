import "server-only";
import { distanceKm } from "@/lib/places";
import { createSecretClient } from "@/lib/supabase/server";
import * as notify from "./notify";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  BookedListing,
  Business,
  Catalog,
  CustomerJob,
  JobStatus,
  JobSummary,
  Lead,
  OwnBusiness,
  Party,
  PriceType,
  Quote,
  QuoteBusiness,
  QuoteStatus,
  QuoteType,
  RequestListItem,
  Urgency,
  VisitFrequency,
} from "@/lib/types";

// A request's id is its private link, with or without a customer account,
// so all of this runs with the secret key and decides here who sees what.
// A customer with an account also has their requests linked to it
// (customer_id), which only this file writes. Businesses know a request by
// its lead_id instead, and never get its id or its customer_id.

const SUMMARY_COLUMNS =
  "id, lead_id, number, category, title, problem, description, listing_id, listing_name, listing_price, listing_price_type, listing_duration, business_id, direct, urgency, time_window, visit_frequency, visit_date, visit_hours, location_label, lat, lng, status, accepted_quote_id, starts_at, hours, move_starts_at, move_by, move_note, cancelled_by, cancel_reason, created_at";
const PRIVATE_COLUMNS = "address, access_notes, customer_name, customer_phone";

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
  direct: boolean; // asked of one business, even after it left LekkerFix
  urgency: Urgency | null;
  time_window: string;
  visit_frequency: VisitFrequency | null;
  visit_date: string | null;
  visit_hours: number | string | null;
  location_label: string;
  lat: number | null;
  lng: number | null;
  status: JobStatus;
  accepted_quote_id: string | null;
  starts_at: string | null;
  hours: number | string | null;
  move_starts_at: string | null;
  move_by: Party | null;
  move_note: string;
  cancelled_by: Party | null;
  cancel_reason: string;
  created_at: string;
};

type PrivateRow = { address: string; access_notes: string; customer_name: string; customer_phone: string };

const QUOTE_COLUMNS =
  "id, job_id, business_id, price_type, price, price_max, message, available, starts_at, hours, status, created_at";

type QuoteRow = {
  id: string;
  job_id: string;
  business_id: string;
  price_type: QuoteType;
  price: number;
  price_max: number | null;
  message: string;
  available: string;
  starts_at: string | null;
  hours: number | string | null;
  status: QuoteStatus;
  created_at: string;
};

const QUOTE_BUSINESS_COLUMNS =
  "id, slug, name, contact_name, color, base_label, lat, lng, years_experience, licence, insured_for, id_checked, background_checked, licence_checked, insurance_checked, status, phone";

type QuoteBusinessRow = {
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
    appointment:
      row.status === "booked" || row.status === "done"
        ? {
            startsAt: row.starts_at,
            hours: hoursOf(row.hours),
            move:
              row.status === "booked" && row.move_starts_at && row.move_by
                ? { startsAt: row.move_starts_at, by: row.move_by, note: row.move_note }
                : null,
          }
        : null,
    cancelledBy: row.status === "cancelled" ? row.cancelled_by : null,
    cancelReason: row.status === "cancelled" ? row.cancel_reason : "",
    photos,
    createdAt: row.created_at,
  };
}

function hoursOf(value: number | string | null) {
  return value === null ? null : Number(value);
}

function toQuote(row: QuoteRow): Quote {
  return {
    id: row.id,
    status: row.status,
    priceType: row.price_type,
    price: row.price,
    priceMax: row.price_max,
    message: row.message,
    available: row.available,
    startsAt: row.starts_at,
    hours: hoursOf(row.hours),
    createdAt: row.created_at,
  };
}

function toQuoteBusiness(row: QuoteBusinessRow): QuoteBusiness {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    contactName: row.contact_name,
    color: row.color,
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
  };
}

async function photosOf(jobId: string) {
  const db = createSecretClient();
  const { data, error } = await db.from("job_photos").select("data_url").eq("job_id", jobId).order("position");
  if (error) fail("Couldn't load photos", error);
  return (data as { data_url: string }[]).map((p) => p.data_url);
}

// --- Creating a request ------------------------------------------------------

export type NewJob = {
  category: string;
  title: string;
  problem: string;
  description: string;
  listing: (BookedListing & { id: string; businessId: string }) | null;
  businessId: string | null;
  urgency: Urgency | null;
  timeWindow: string;
  visit: { frequency: VisitFrequency; date: string; hours: number } | null;
  location: { label: string; lat?: number; lng?: number };
  address: string;
  accessNotes: string;
  name: string;
  phone: string;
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
      direct: job.businessId !== null,
      urgency: job.urgency,
      time_window: job.timeWindow,
      visit_frequency: job.visit?.frequency ?? null,
      visit_date: job.visit?.date ?? null,
      visit_hours: job.visit?.hours ?? null,
      location_label: job.location.label,
      lat: job.location.lat ?? null,
      lng: job.location.lng ?? null,
      address: job.address,
      access_notes: job.accessNotes,
      customer_name: job.name,
      customer_phone: job.phone,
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
// Quotes count the way the request's page shows them: sent, from businesses
// still listed.
export async function customerRequests(db: SupabaseClient, customerId: string): Promise<RequestListItem[]> {
  const { data, error } = await db
    .from("jobs")
    .select("id, number, category, title, status, starts_at, created_at")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) fail("Couldn't load your requests", error);
  const jobs = data as Pick<JobRow, "id" | "number" | "category" | "title" | "status" | "starts_at" | "created_at">[];
  if (!jobs.length) return [];

  const secret = createSecretClient();
  const quotes = await secret
    .from("quotes")
    .select("job_id, business_id, status")
    .in("job_id", jobs.map((j) => j.id))
    .in("status", ["sent", "accepted"]);
  if (quotes.error) fail("Couldn't load quotes", quotes.error);
  const quoteRows = quotes.data as Pick<QuoteRow, "job_id" | "business_id" | "status">[];

  const businessIds = [...new Set(quoteRows.map((q) => q.business_id))];
  const businesses = businessIds.length
    ? await secret.from("businesses").select("id, name, status").in("id", businessIds)
    : { data: [] as { id: string; name: string; status: string }[], error: null };
  if (businesses.error) fail("Couldn't load businesses", businesses.error);
  const byId = new Map((businesses.data as { id: string; name: string; status: string }[]).map((b) => [b.id, b]));

  return jobs.map((job) => {
    const mine = quoteRows.filter((q) => q.job_id === job.id);
    const booked = mine.find((q) => q.status === "accepted");
    return {
      id: job.id,
      number: job.number,
      service: job.category,
      title: job.title,
      status: job.status,
      createdAt: job.created_at,
      quotes: mine.filter((q) => q.status === "sent" && byId.get(q.business_id)?.status === "approved").length,
      bookedWith: (booked && byId.get(booked.business_id)?.name) ?? null,
      startsAt: job.status === "booked" ? job.starts_at : null,
    };
  });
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

// --- Who gets a request --------------------------------------------------------

type Coverage = Pick<Business, "id" | "services" | "lat" | "lng" | "radiusKm">;

function distanceTo(job: Pick<JobRow, "lat" | "lng">, business: Pick<Coverage, "lat" | "lng">) {
  if (job.lat === null || job.lng === null || business.lat === null || business.lng === null) return undefined;
  return Math.round(distanceKm({ lat: job.lat, lng: job.lng }, { lat: business.lat, lng: business.lng }) * 10) / 10;
}

// A business sees a request for a service it offers, inside its travel
// radius, unless the customer asked a different business (or asked one that
// has since left LekkerFix: only the customer can send it to others).
function covers(business: Coverage, job: Pick<JobRow, "category" | "business_id" | "direct" | "lat" | "lng">) {
  if (job.business_id) return job.business_id === business.id;
  if (job.direct) return false;
  if (!business.services.includes(job.category)) return false;
  const km = distanceTo(job, business);
  return km === undefined || km <= business.radiusKm;
}

// The listed businesses a request goes to.
export function matchingBusinesses(catalog: Catalog, job: Pick<JobRow, "category" | "business_id" | "direct" | "lat" | "lng">) {
  return catalog.businesses.filter((b) => covers(b, job));
}

// How many listed businesses a request goes to.
export function matchingCount(catalog: Catalog, job: Pick<JobRow, "category" | "business_id" | "direct" | "lat" | "lng">) {
  return catalog.businesses.filter((b) => covers(b, job)).length;
}

// --- The customer's view -------------------------------------------------------

// Without photos (photos: []) when withPhotos is false, for checking for news.
export async function getCustomerJob(id: string, catalog: Catalog, withPhotos = true): Promise<CustomerJob | null> {
  if (!isUuid(id)) return null;
  const db = createSecretClient();
  const { data, error } = await db.from("jobs").select(`${SUMMARY_COLUMNS}, ${PRIVATE_COLUMNS}`).eq("id", id).maybeSingle();
  if (error) fail("Couldn't load the request", error);
  if (!data) return null;
  const row = data as JobRow & PrivateRow;

  const [photos, quotes, declines] = await Promise.all([
    withPhotos ? photosOf(id) : [],
    db.from("quotes").select(QUOTE_COLUMNS).eq("job_id", id).in("status", ["sent", "accepted"]).order("created_at"),
    db.from("lead_declines").select("businesses (name)").eq("job_id", id).order("created_at"),
  ]);
  if (quotes.error) fail("Couldn't load quotes", quotes.error);
  if (declines.error) fail("Couldn't load the request", declines.error);
  const declinedBy = (declines.data as unknown as { businesses: { name: string } | null }[]).flatMap((d) =>
    d.businesses ? [d.businesses.name] : [],
  );
  const quoteRows = quotes.data as QuoteRow[];

  const ids = [...new Set([...quoteRows.map((q) => q.business_id), ...(row.business_id ? [row.business_id] : [])])];
  const businesses = ids.length
    ? await db.from("businesses").select(QUOTE_BUSINESS_COLUMNS).in("id", ids)
    : { data: [] as QuoteBusinessRow[], error: null };
  if (businesses.error) fail("Couldn't load businesses", businesses.error);
  const byId = new Map((businesses.data as QuoteBusinessRow[]).map((b) => [b.id, b]));
  const requested = row.business_id ? byId.get(row.business_id) : undefined;

  return {
    ...toSummary(row, photos),
    address: row.address,
    accessNotes: row.access_notes,
    name: row.customer_name,
    phone: row.customer_phone,
    requested: requested ? { slug: requested.slug, name: requested.name } : null,
    requestedGone: row.direct && !row.business_id,
    matching: matchingCount(catalog, row),
    declinedBy,
    quotes: quoteRows.flatMap((q) => {
      const business = byId.get(q.business_id);
      // A suspended business's open quotes are no longer offered.
      if (!business || (business.status !== "approved" && q.status !== "accepted")) return [];
      return [
        {
          ...toQuote(q),
          business: toQuoteBusiness(business),
          phone: q.status === "accepted" ? business.phone : undefined,
        },
      ];
    }),
  };
}

export async function acceptQuote(jobId: string, quoteId: string) {
  if (!isUuid(jobId) || !isUuid(quoteId)) return false;
  const db = createSecretClient();
  const { data, error } = await db.rpc("accept_quote", { p_job_id: jobId, p_quote_id: quoteId });
  if (error) fail("Couldn't book the quote", error);
  if (data === true) notify.booked(jobId);
  return data === true;
}

export async function cancelJob(jobId: string) {
  if (!isUuid(jobId)) return false;
  const db = createSecretClient();
  const { data, error } = await db
    .from("jobs")
    .update({ status: "cancelled", cancelled_at: new Date().toISOString(), cancelled_by: "customer" })
    .eq("id", jobId)
    .eq("status", "open")
    .select("id");
  if (error) fail("Couldn't cancel the request", error);
  return (data ?? []).length > 0;
}

// Sends a request made to one business to every business that covers it.
export async function openToEveryone(jobId: string) {
  if (!isUuid(jobId)) return false;
  const db = createSecretClient();
  const { data, error } = await db
    .from("jobs")
    .update({ business_id: null, direct: false })
    .eq("id", jobId)
    .eq("status", "open")
    .select("id");
  if (error) fail("Couldn't update the request", error);
  return (data ?? []).length > 0;
}

// --- The business's view -------------------------------------------------------

// What a business offers and where, for matching requests: its main
// service plus the services of its active listings.
async function coverageOf(business: OwnBusiness): Promise<Coverage> {
  const db = createSecretClient();
  const { data, error } = await db.from("listings").select("category").eq("business_id", business.id).eq("active", true);
  if (error) fail("Couldn't load your services", error);
  const services = [...new Set([business.service, ...(data as { category: string }[]).map((l) => l.category)])];
  return { id: business.id, services, lat: business.lat, lng: business.lng, radiusKm: business.radiusKm };
}

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? "";
}

function toLead(
  row: JobRow & Partial<PrivateRow>,
  coverage: Coverage,
  mine: QuoteRow | undefined,
  quoteCount: number,
  photos: string[] = [],
): Lead {
  const chosenMe = Boolean(mine && row.accepted_quote_id === mine.id && mine.status === "accepted");
  // The customer's details only while the job is on (or done), not once
  // either side has cancelled it.
  const bookedWithMe = chosenMe && row.status !== "cancelled";
  const summary = toSummary(row, photos);
  return {
    ...summary,
    // Only the booked business sees the appointment, and why it was cancelled.
    appointment: bookedWithMe ? summary.appointment : null,
    cancelledBy: chosenMe ? summary.cancelledBy : null,
    cancelReason: chosenMe ? summary.cancelReason : "",
    // Never the job's own id: that is the customer's private link.
    id: row.lead_id,
    // Where exactly only for the business they booked; the others get the
    // area's name and how far it is.
    location: bookedWithMe ? summary.location : { label: row.location_label },
    km: distanceTo(row, coverage),
    customerFirstName: firstName(row.customer_name ?? ""),
    direct: row.business_id === coverage.id,
    myQuote: mine ? toQuote(mine) : null,
    quoteCount,
    contact:
      bookedWithMe && row.customer_name !== undefined
        ? {
            name: row.customer_name,
            phone: row.customer_phone ?? "",
            address: row.address ?? "",
            accessNotes: row.access_notes ?? "",
          }
        : null,
  };
}

export type LeadLists = { open: Lead[]; quoted: Lead[]; booked: Lead[]; closed: Lead[] };

// Requests for a business: new ones it can quote on, ones it has quoted,
// and ones it is booked for.
export async function leadsFor(business: OwnBusiness): Promise<LeadLists> {
  const lists: LeadLists = { open: [], quoted: [], booked: [], closed: [] };
  if (business.status !== "approved") return lists;
  const db = createSecretClient();
  const coverage = await coverageOf(business);

  const [openJobs, myQuotes, declined] = await Promise.all([
    db
      .from("jobs")
      .select(`${SUMMARY_COLUMNS}, customer_name`)
      .eq("status", "open")
      .in("category", coverage.services)
      .order("created_at", { ascending: false })
      .limit(200),
    db.from("quotes").select(QUOTE_COLUMNS).eq("business_id", business.id).order("created_at", { ascending: false }).limit(200),
    declinedJobIds(business.id),
  ]);
  if (openJobs.error) fail("Couldn't load requests", openJobs.error);
  if (myQuotes.error) fail("Couldn't load your quotes", myQuotes.error);

  const quotes = myQuotes.data as QuoteRow[];
  const quotedIds = quotes.map((q) => q.job_id);
  const quotedJobs = quotedIds.length
    ? await db.from("jobs").select(`${SUMMARY_COLUMNS}, ${PRIVATE_COLUMNS}`).in("id", quotedIds)
    : { data: [] as (JobRow & PrivateRow)[], error: null };
  if (quotedJobs.error) fail("Couldn't load your requests", quotedJobs.error);

  // Requests asked of this business directly, in a service it no longer lists.
  const direct = await db
    .from("jobs")
    .select(`${SUMMARY_COLUMNS}, customer_name`)
    .eq("status", "open")
    .eq("business_id", business.id)
    .limit(100);
  if (direct.error) fail("Couldn't load requests", direct.error);

  const candidates = new Map<string, JobRow & Partial<PrivateRow>>();
  for (const row of [...(openJobs.data as JobRow[]), ...(direct.data as JobRow[])]) {
    if (covers(coverage, row) && !declined.has(row.id)) candidates.set(row.id, row);
  }
  const allIds = [...new Set([...candidates.keys(), ...quotedIds])];
  const counts = await quoteCounts(allIds);
  const mineByJob = new Map(quotes.map((q) => [q.job_id, q]));

  for (const row of candidates.values()) {
    if (mineByJob.has(row.id)) continue;
    lists.open.push(toLead(row, coverage, undefined, counts.get(row.id) ?? 0));
  }
  for (const row of quotedJobs.data as (JobRow & PrivateRow)[]) {
    const mine = mineByJob.get(row.id);
    const lead = toLead(row, coverage, mine, counts.get(row.id) ?? 0);
    if (lead.contact) lists.booked.push(lead);
    else if (row.status === "open" && mine?.status === "sent") lists.quoted.push(lead);
    else lists.closed.push(lead);
  }
  const newest = (a: Lead, b: Lead) => b.createdAt.localeCompare(a.createdAt);
  lists.open.sort(newest);
  lists.quoted.sort(newest);
  // Coming up first, soonest first; done jobs after them, newest first.
  const soonest = (a: Lead, b: Lead) =>
    (a.appointment?.startsAt ?? "9999").localeCompare(b.appointment?.startsAt ?? "9999");
  lists.booked.sort(
    (a, b) =>
      Number(a.status === "done") - Number(b.status === "done") ||
      (a.status === "done" ? newest(a, b) : soonest(a, b)),
  );
  lists.closed.sort(newest);
  return lists;
}

// Requests this business turned down, which it doesn't see again.
async function declinedJobIds(businessId: string) {
  const db = createSecretClient();
  const { data, error } = await db.from("lead_declines").select("job_id").eq("business_id", businessId).limit(1000);
  if (error) fail("Couldn't load requests", error);
  return new Set((data as { job_id: string }[]).map((d) => d.job_id));
}

async function quoteCounts(jobIds: string[]) {
  const counts = new Map<string, number>();
  if (!jobIds.length) return counts;
  const db = createSecretClient();
  const { data, error } = await db.from("quotes").select("job_id").in("job_id", jobIds).in("status", ["sent", "accepted"]);
  if (error) fail("Couldn't count quotes", error);
  for (const { job_id } of data as { job_id: string }[]) counts.set(job_id, (counts.get(job_id) ?? 0) + 1);
  return counts;
}

// One request as a business sees it, by its lead id, with the job's own id
// for the changes below. Null when it isn't theirs to see.
async function findLead(business: OwnBusiness, leadId: string) {
  if (business.status !== "approved" || !isUuid(leadId)) return null;
  const db = createSecretClient();
  const [job, coverage] = await Promise.all([
    db.from("jobs").select(`${SUMMARY_COLUMNS}, ${PRIVATE_COLUMNS}`).eq("lead_id", leadId).maybeSingle(),
    coverageOf(business),
  ]);
  if (job.error) fail("Couldn't load the request", job.error);
  const row = job.data as (JobRow & PrivateRow) | null;
  if (!row) return null;
  const mine = await db.from("quotes").select(QUOTE_COLUMNS).eq("job_id", row.id).eq("business_id", business.id).maybeSingle();
  if (mine.error) fail("Couldn't load your quote", mine.error);
  const quote = (mine.data as QuoteRow | null) ?? undefined;
  // New requests only while open, in their area and not turned down;
  // anything they quoted on stays visible.
  if (!quote && !(row.status === "open" && covers(coverage, row) && !(await declinedJobIds(business.id)).has(row.id))) {
    return null;
  }
  const [photos, counts] = await Promise.all([photosOf(row.id), quoteCounts([row.id])]);
  return { jobId: row.id, lead: toLead(row, coverage, quote, counts.get(row.id) ?? 0, photos) };
}

export async function leadFor(business: OwnBusiness, leadId: string): Promise<Lead | null> {
  return (await findLead(business, leadId))?.lead ?? null;
}

export type QuoteInput = {
  priceType: QuoteType;
  price: number;
  priceMax: number | null;
  message: string;
  available: string;
  startsAt: string; // the day and time they offer to come
  hours: number | null;
};

// Sends a quote, or updates one the customer hasn't answered yet.
export async function saveQuote(business: OwnBusiness, leadId: string, input: QuoteInput) {
  const found = await findLead(business, leadId);
  if (!found || found.lead.status !== "open") return "This request is no longer open.";
  const { jobId, lead } = found;
  if (lead.myQuote && lead.myQuote.status !== "sent" && lead.myQuote.status !== "withdrawn") {
    return "The customer has already answered this quote.";
  }
  const db = createSecretClient();
  const values = {
    price_type: input.priceType,
    price: input.price,
    price_max: input.priceMax,
    message: input.message,
    available: input.available,
    starts_at: input.startsAt,
    hours: input.hours,
    status: "sent" as const,
  };
  const { error } = lead.myQuote
    ? await db.from("quotes").update(values).eq("id", lead.myQuote.id).in("status", ["sent", "withdrawn"])
    : await db.from("quotes").insert({ ...values, job_id: jobId, business_id: business.id });
  if (error) fail("Couldn't save the quote", error);
  notify.quoteSent(jobId, business.id, lead.myQuote?.status === "sent");
  return null;
}

// False when there was no unanswered quote to withdraw.
export async function withdrawQuote(business: OwnBusiness, leadId: string) {
  if (business.status !== "approved" || !isUuid(leadId)) return false;
  const db = createSecretClient();
  const job = await db.from("jobs").select("id").eq("lead_id", leadId).maybeSingle();
  if (job.error) fail("Couldn't load the request", job.error);
  const jobId = (job.data as { id: string } | null)?.id;
  if (!jobId) return false;
  const { data, error } = await db
    .from("quotes")
    .update({ status: "withdrawn" })
    .eq("job_id", jobId)
    .eq("business_id", business.id)
    .eq("status", "sent")
    .select("id");
  if (error) fail("Couldn't withdraw the quote", error);
  return (data ?? []).length > 0;
}

// The booked business marks the work as finished.
export async function markDone(business: OwnBusiness, leadId: string) {
  const found = await findLead(business, leadId);
  if (!found?.lead.contact || found.lead.status !== "booked") return false;
  const { jobId } = found;
  const db = createSecretClient();
  const { error } = await db
    .from("jobs")
    .update({ status: "done", done_at: new Date().toISOString() })
    .eq("id", jobId)
    .eq("status", "booked");
  if (error) fail("Couldn't update the request", error);
  return true;
}

// --- Turning down a request ------------------------------------------------------

// A business turns down a request the customer asked of it directly. The
// request then goes to the other businesses nearby, never back to this one,
// and the customer is told. Any quote it sent is taken back.
export async function declineLead(business: OwnBusiness, leadId: string) {
  const found = await findLead(business, leadId);
  if (!found || !found.lead.direct || found.lead.status !== "open" || found.lead.contact) return false;
  const { jobId } = found;
  const db = createSecretClient();
  const { data, error } = await db
    .from("jobs")
    .update({ business_id: null, direct: false })
    .eq("id", jobId)
    .eq("status", "open")
    .eq("business_id", business.id)
    .select("id");
  if (error) fail("Couldn't update the request", error);
  if (!(data ?? []).length) return false;
  const declined = await db.from("lead_declines").upsert({ job_id: jobId, business_id: business.id });
  if (declined.error) fail("Couldn't save that you turned it down", declined.error);
  const quote = await db.from("quotes").delete().eq("job_id", jobId).eq("business_id", business.id).eq("status", "sent");
  if (quote.error) fail("Couldn't take back your quote", quote.error);
  notify.declined(jobId, business.id);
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
  return found?.lead.contact && found.lead.status === "booked" ? found.jobId : null;
}

// One side asks for a new time. It replaces any new time asked before; the
// confirmed time stays until the other side accepts.
async function askToMove(jobId: string, by: Party, startsAt: string, note: string) {
  const job = await bookedJob(jobId);
  if (!job) return false;
  const db = createSecretClient();
  const { data, error } = await db
    .from("jobs")
    .update({ move_starts_at: startsAt, move_by: by, move_note: note })
    .eq("id", jobId)
    .eq("status", "booked")
    .select("id");
  if (error) fail("Couldn't ask for the new time", error);
  if (!(data ?? []).length) return false;
  notify.moveAsked(jobId, by);
  return true;
}

export type MoveAnswer = "accepted" | "declined" | "withdrawn";

// The other side accepts the new time, or turns it down; the side that
// asked can take it back. False when there's no new time waiting, or it has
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

async function cancelBooked(jobId: string, by: Party, reason: string) {
  if (!isUuid(jobId)) return false;
  const db = createSecretClient();
  const { data, error } = await db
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
    .eq("status", "booked")
    .select("id");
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
