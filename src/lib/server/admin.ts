import "server-only";
import { cache } from "react";
import { createUserClient } from "@/lib/supabase/server";
import type {
  AccountKind,
  BookedListing,
  BusinessStatus,
  JobStatus,
  JobSummary,
  OwnBusiness,
  OwnListing,
  Party,
  PriceType,
  Quote,
  QuoteStatus,
  QuoteType,
  Role,
  Service,
  Urgency,
  VisitFrequency,
} from "@/lib/types";
import { requireAdmin } from "./auth";
import { OWN_BUSINESS_COLUMNS, OWN_LISTING_COLUMNS, toOwnBusiness, toOwnListing, type OwnBusinessRow } from "./businesses";
import { CATEGORY_COLUMNS, toService, type CategoryRow, type ListingRow } from "./catalog";
import { isUuid } from "./jobs";

// Reads for the admin area. Each one checks the person is an admin, then
// reads as them, so the admin access rules in the database apply as well.

type Db = Awaited<ReturnType<typeof createUserClient>>;
type Result = { data: unknown; error: { message: string } | null };
type Counted = { count: number | null; error: { message: string } | null };

// Lists show the newest rows only; search finds older ones.
export const LIST_LIMIT = 200;

async function adminDb() {
  await requireAdmin();
  return createUserClient();
}

function fail(what: string, error: { message: string }): never {
  throw new Error(`${what}: ${error.message}`);
}

function rows<T>(result: Result, what: string) {
  if (result.error) fail(what, result.error);
  return (result.data ?? []) as T[];
}

function total(result: Counted, what: string) {
  if (result.error) fail(what, result.error);
  return result.count ?? 0;
}

// Reads rows for a long list of ids a hundred at a time, so the request
// URL stays short.
async function rowsIn<T>(ids: string[], load: (chunk: string[]) => PromiseLike<Result>, what: string) {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 100) chunks.push(ids.slice(i, i + 100));
  const results = await Promise.all(chunks.map((chunk) => load(chunk)));
  return results.flatMap((result) => rows<T>(result, what));
}

// Search text that is safe inside a filter: letters, numbers and the few
// symbols names and emails use.
export function cleanSearch(value: string | undefined) {
  return (value ?? "")
    .replace(/[^\p{L}\p{N} @.+'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}

// --- Services (categories) ----------------------------------------------------

export type AdminService = Service & { active: boolean; position: number };

const ADMIN_CATEGORY_COLUMNS = `${CATEGORY_COLUMNS}, active, position`;
type AdminCategoryRow = CategoryRow & { active: boolean; position: number };

// Every service, hidden ones too, read once per request.
export const getAllServices = cache(async (): Promise<AdminService[]> => {
  const db = await adminDb();
  const result = await db.from("categories").select(ADMIN_CATEGORY_COLUMNS).order("position").order("name");
  return rows<AdminCategoryRow>(result, "Couldn't load services").map((row) => ({
    ...toService(row),
    active: row.active,
    position: row.position,
  }));
});

// How many rows of a table use each service, read a page at a time.
async function countByCategory(db: Db, table: "businesses" | "listings") {
  const PAGE = 1000;
  const counts = new Map<string, number>();
  for (let from = 0; ; from += PAGE) {
    const result = await db
      .from(table)
      .select("category")
      .order("id")
      .range(from, from + PAGE - 1);
    const page = rows<{ category: string }>(result, "Couldn't count services");
    for (const { category } of page) counts.set(category, (counts.get(category) ?? 0) + 1);
    if (page.length < PAGE) return counts;
  }
}

export type AdminServiceUse = AdminService & { businesses: number; listings: number };

export async function getServiceList(): Promise<AdminServiceUse[]> {
  const db = await adminDb();
  const [services, businesses, listings] = await Promise.all([
    getAllServices(),
    countByCategory(db, "businesses"),
    countByCategory(db, "listings"),
  ]);
  return services.map((s) => ({ ...s, businesses: businesses.get(s.slug) ?? 0, listings: listings.get(s.slug) ?? 0 }));
}

export async function getServiceDetail(slug: string) {
  const service = (await getAllServices()).find((s) => s.slug === slug);
  if (!service) return null;
  const db = await adminDb();
  const [businesses, listings, requests] = await Promise.all([
    db.from("businesses").select("id", { count: "exact", head: true }).eq("category", slug),
    db.from("listings").select("id", { count: "exact", head: true }).eq("category", slug),
    db.from("jobs").select("id", { count: "exact", head: true }).eq("category", slug),
  ]);
  return {
    service,
    use: {
      businesses: total(businesses, "Couldn't count businesses"),
      listings: total(listings, "Couldn't count listings"),
      requests: total(requests, "Couldn't count requests"),
    },
  };
}

// --- Businesses ---------------------------------------------------------------

export type AdminBusiness = OwnBusiness & { ownerEmail: string };

// The small version of a business shown next to requests, quotes and accounts.
export type BusinessLink = { id: string; slug: string; name: string; status: BusinessStatus; color: string };
const BUSINESS_LINK_COLUMNS = "id, slug, name, status, color";

async function withOwnerEmails(db: Db, list: OwnBusinessRow[]): Promise<AdminBusiness[]> {
  const ids = [...new Set(list.map((b) => b.owner_id))];
  const profiles = await rowsIn<{ id: string; email: string }>(
    ids,
    (chunk) => db.from("profiles").select("id, email").in("id", chunk),
    "Couldn't load owners",
  );
  const emails = new Map(profiles.map((p) => [p.id, p.email]));
  return list.map((row) => ({ ...toOwnBusiness(row), ownerEmail: emails.get(row.owner_id) ?? "" }));
}

export type BusinessFilter = "all" | BusinessStatus;

export async function listBusinesses({ status, q }: { status: BusinessFilter; q: string }) {
  const db = await adminDb();
  let query = db
    .from("businesses")
    .select(OWN_BUSINESS_COLUMNS, { count: "exact" })
    .order("created_at", { ascending: false })
    .limit(LIST_LIMIT);
  if (status !== "all") query = query.eq("status", status);
  if (q) query = query.ilike("name", `%${q}%`);

  const head = () => db.from("businesses").select("id", { count: "exact", head: true });
  const [list, all, pending, approved, suspended] = await Promise.all([
    query,
    head(),
    head().eq("status", "pending"),
    head().eq("status", "approved"),
    head().eq("status", "suspended"),
  ]);
  const what = "Couldn't load businesses";
  return {
    businesses: await withOwnerEmails(db, rows<OwnBusinessRow>(list, what)),
    matching: total(list, what),
    counts: {
      all: total(all, what),
      pending: total(pending, what),
      approved: total(approved, what),
      suspended: total(suspended, what),
    } satisfies Record<BusinessFilter, number>,
  };
}

export type BusinessQuote = {
  id: string;
  status: QuoteStatus;
  priceType: QuoteType;
  price: number;
  priceMax: number | null;
  createdAt: string;
  job: { id: string; number: number; title: string; status: JobStatus } | null;
};

export async function getBusinessDetail(id: string) {
  if (!isUuid(id)) return null;
  const db = await adminDb();
  const quotes = () => db.from("quotes").select("id", { count: "exact", head: true }).eq("business_id", id);
  const [business, listings, sent, booked, direct, latest] = await Promise.all([
    db.from("businesses").select(OWN_BUSINESS_COLUMNS).eq("id", id).maybeSingle(),
    db.from("listings").select(OWN_LISTING_COLUMNS).eq("business_id", id).order("position").order("created_at"),
    quotes(),
    quotes().eq("status", "accepted"),
    db.from("jobs").select("id", { count: "exact", head: true }).eq("business_id", id),
    db
      .from("quotes")
      .select("id, job_id, status, price_type, price, price_max, created_at")
      .eq("business_id", id)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);
  if (business.error) fail("Couldn't load the business", business.error);
  if (!business.data) return null;
  const row = business.data as OwnBusinessRow;

  const quoteRows = rows<{
    id: string;
    job_id: string;
    status: QuoteStatus;
    price_type: QuoteType;
    price: number;
    price_max: number | null;
    created_at: string;
  }>(latest, "Couldn't load quotes");
  const [owner, jobs] = await Promise.all([
    db.from("profiles").select("id, email, full_name, role").eq("id", row.owner_id).maybeSingle(),
    rowsIn<{ id: string; number: number; title: string; status: JobStatus }>(
      [...new Set(quoteRows.map((q) => q.job_id))],
      (chunk) => db.from("jobs").select("id, number, title, status").in("id", chunk),
      "Couldn't load requests",
    ),
  ]);
  if (owner.error) fail("Couldn't load the owner", owner.error);
  const ownerRow = owner.data as { id: string; email: string; full_name: string; role: Role } | null;
  const jobById = new Map(jobs.map((j) => [j.id, j]));

  return {
    business: toOwnBusiness(row),
    owner: ownerRow ? { id: ownerRow.id, email: ownerRow.email, name: ownerRow.full_name, role: ownerRow.role } : null,
    listings: rows<ListingRow & { active: boolean; position: number }>(listings, "Couldn't load services").map(
      toOwnListing,
    ) satisfies OwnListing[],
    counts: {
      quotes: total(sent, "Couldn't count quotes"),
      booked: total(booked, "Couldn't count bookings"),
      direct: total(direct, "Couldn't count requests"),
    },
    quotes: quoteRows.map(
      (q): BusinessQuote => ({
        id: q.id,
        status: q.status,
        priceType: q.price_type,
        price: q.price,
        priceMax: q.price_max,
        createdAt: q.created_at,
        job: jobById.get(q.job_id) ?? null,
      }),
    ),
  };
}

// --- Requests -----------------------------------------------------------------

export type AdminJobRow = {
  id: string;
  number: number;
  service: string;
  title: string;
  area: string;
  status: JobStatus;
  direct: boolean; // asked of one business
  quotes: number;
  createdAt: string;
};

const JOB_LIST_COLUMNS = "id, number, category, title, location_label, status, business_id, created_at";

type JobListRow = {
  id: string;
  number: number;
  category: string;
  title: string;
  location_label: string;
  status: JobStatus;
  business_id: string | null;
  created_at: string;
};

async function toJobRows(db: Db, list: JobListRow[]): Promise<AdminJobRow[]> {
  const quotes = await rowsIn<{ job_id: string }>(
    list.map((j) => j.id),
    (chunk) => db.from("quotes").select("job_id").in("job_id", chunk),
    "Couldn't count quotes",
  );
  const counts = new Map<string, number>();
  for (const { job_id } of quotes) counts.set(job_id, (counts.get(job_id) ?? 0) + 1);
  return list.map((j) => ({
    id: j.id,
    number: j.number,
    service: j.category,
    title: j.title,
    area: j.location_label,
    status: j.status,
    direct: j.business_id !== null,
    quotes: counts.get(j.id) ?? 0,
    createdAt: j.created_at,
  }));
}

export type JobFilter = "all" | JobStatus;

// q finds a request by its number ("1042" or "#1042") or by words in its title.
export async function listRequests({ status, q }: { status: JobFilter; q: string }) {
  const db = await adminDb();
  let query = db
    .from("jobs")
    .select(JOB_LIST_COLUMNS, { count: "exact" })
    .order("created_at", { ascending: false })
    .limit(LIST_LIMIT);
  if (status !== "all") query = query.eq("status", status);
  const number = q.replace(/^#/, "");
  if (/^\d{1,12}$/.test(number)) query = query.eq("number", Number(number));
  else if (q) query = query.ilike("title", `%${q}%`);

  const head = () => db.from("jobs").select("id", { count: "exact", head: true });
  const [list, all, open, booked, done, cancelled] = await Promise.all([
    query,
    head(),
    head().eq("status", "open"),
    head().eq("status", "booked"),
    head().eq("status", "done"),
    head().eq("status", "cancelled"),
  ]);
  const what = "Couldn't load requests";
  return {
    requests: await toJobRows(db, rows<JobListRow>(list, what)),
    matching: total(list, what),
    counts: {
      all: total(all, what),
      open: total(open, what),
      booked: total(booked, what),
      done: total(done, what),
      cancelled: total(cancelled, what),
    } satisfies Record<JobFilter, number>,
  };
}

const JOB_COLUMNS =
  "id, number, category, title, problem, description, listing_id, listing_name, listing_price, listing_price_type, listing_duration, business_id, urgency, time_window, visit_frequency, visit_date, visit_hours, location_label, lat, lng, address, access_notes, customer_name, customer_phone, status, accepted_quote_id, booked_at, done_at, cancelled_at, starts_at, hours, move_starts_at, move_by, move_note, cancelled_by, cancel_reason, created_at";

type JobRow = {
  id: string;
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
  urgency: Urgency | null;
  time_window: string;
  visit_frequency: VisitFrequency | null;
  visit_date: string | null;
  visit_hours: number | string | null;
  location_label: string;
  lat: number | null;
  lng: number | null;
  address: string;
  access_notes: string;
  customer_name: string;
  customer_phone: string;
  status: JobStatus;
  accepted_quote_id: string | null;
  booked_at: string | null;
  done_at: string | null;
  cancelled_at: string | null;
  starts_at: string | null;
  hours: number | string | null;
  move_starts_at: string | null;
  move_by: Party | null;
  move_note: string;
  cancelled_by: Party | null;
  cancel_reason: string;
  created_at: string;
};

type QuoteRow = {
  id: string;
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

// A request with everything, including the customer's private details.
export type AdminJob = JobSummary & {
  address: string;
  accessNotes: string;
  customerName: string;
  customerPhone: string;
  acceptedQuoteId: string | null;
  bookedAt: string | null;
  doneAt: string | null;
  cancelledAt: string | null;
  requested: BusinessLink | null;
  quotes: (Quote & { business: BusinessLink | null })[];
};

export async function getRequestDetail(id: string): Promise<AdminJob | null> {
  if (!isUuid(id)) return null;
  const db = await adminDb();
  const [job, photos, quotes] = await Promise.all([
    db.from("jobs").select(JOB_COLUMNS).eq("id", id).maybeSingle(),
    db.from("job_photos").select("data_url").eq("job_id", id).order("position"),
    db
      .from("quotes")
      .select("id, business_id, price_type, price, price_max, message, available, starts_at, hours, status, created_at")
      .eq("job_id", id)
      .order("created_at"),
  ]);
  if (job.error) fail("Couldn't load the request", job.error);
  if (!job.data) return null;
  const row = job.data as JobRow;
  const quoteRows = rows<QuoteRow>(quotes, "Couldn't load quotes");

  const ids = [...new Set([...quoteRows.map((q) => q.business_id), ...(row.business_id ? [row.business_id] : [])])];
  const businesses = await rowsIn<BusinessLink>(
    ids,
    (chunk) => db.from("businesses").select(BUSINESS_LINK_COLUMNS).in("id", chunk),
    "Couldn't load businesses",
  );
  const byId = new Map(businesses.map((b) => [b.id, b]));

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
            hours: row.hours === null ? null : Number(row.hours),
            move:
              row.status === "booked" && row.move_starts_at && row.move_by
                ? { startsAt: row.move_starts_at, by: row.move_by, note: row.move_note }
                : null,
          }
        : null,
    cancelledBy: row.status === "cancelled" ? row.cancelled_by : null,
    cancelReason: row.status === "cancelled" ? row.cancel_reason : "",
    photos: rows<{ data_url: string }>(photos, "Couldn't load photos").map((p) => p.data_url),
    createdAt: row.created_at,
    address: row.address,
    accessNotes: row.access_notes,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    acceptedQuoteId: row.accepted_quote_id,
    bookedAt: row.booked_at,
    doneAt: row.done_at,
    cancelledAt: row.cancelled_at,
    requested: row.business_id ? (byId.get(row.business_id) ?? null) : null,
    quotes: quoteRows.map((q) => ({
      id: q.id,
      status: q.status,
      priceType: q.price_type,
      price: q.price,
      priceMax: q.price_max,
      message: q.message,
      available: q.available,
      startsAt: q.starts_at,
      hours: q.hours === null ? null : Number(q.hours),
      createdAt: q.created_at,
      business: byId.get(q.business_id) ?? null,
    })),
  };
}

// --- Accounts -----------------------------------------------------------------

export type AdminAccount = {
  id: string;
  email: string;
  name: string;
  role: Role;
  kind: AccountKind;
  createdAt: string;
  business: BusinessLink | null;
};

export type AccountFilter = "all" | "customer" | "admin";

// q is cleaned with cleanSearch, so it can't break out of the filter.
export async function listAccounts({ role, q }: { role: AccountFilter; q: string }) {
  const db = await adminDb();
  let query = db
    .from("profiles")
    .select("id, email, full_name, role, account_type, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .limit(LIST_LIMIT);
  if (role === "admin") query = query.eq("role", "admin");
  if (role === "customer") query = query.eq("account_type", "customer");
  if (q) {
    // Spaces become wildcards, so the filter needs no quoting.
    const pattern = `*${q.replace(/ /g, "*")}*`;
    query = query.or(`email.ilike.${pattern},full_name.ilike.${pattern}`);
  }

  const head = () => db.from("profiles").select("id", { count: "exact", head: true });
  const [list, all, customers, admins] = await Promise.all([
    query,
    head(),
    head().eq("account_type", "customer"),
    head().eq("role", "admin"),
  ]);
  const what = "Couldn't load accounts";
  type ProfileRow = { id: string; email: string; full_name: string; role: Role; account_type: AccountKind; created_at: string };
  const profiles = rows<ProfileRow>(list, what);
  const counts: Record<AccountFilter, number> = {
    all: total(all, what),
    customer: total(customers, what),
    admin: total(admins, what),
  };

  const owned = await rowsIn<BusinessLink & { owner_id: string }>(
    profiles.map((p) => p.id),
    (chunk) => db.from("businesses").select(`${BUSINESS_LINK_COLUMNS}, owner_id`).in("owner_id", chunk),
    "Couldn't load businesses",
  );
  const byOwner = new Map(owned.map(({ owner_id, ...b }) => [owner_id, b]));

  return {
    accounts: profiles.map(
      (p): AdminAccount => ({
        id: p.id,
        email: p.email,
        name: p.full_name,
        role: p.role === "admin" ? "admin" : "user",
        kind: p.account_type === "customer" ? "customer" : "business",
        createdAt: p.created_at,
        business: byOwner.get(p.id) ?? null,
      }),
    ),
    matching: total(list, what),
    counts,
  };
}

// --- Overview -----------------------------------------------------------------

export async function getOverview() {
  const db = await adminDb();
  // Called after the session is read, so this is request time.
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const businesses = () => db.from("businesses").select("id", { count: "exact", head: true });
  const jobs = () => db.from("jobs").select("id", { count: "exact", head: true });

  const [pending, approved, suspended, open, week, accounts, services, waiting, latest] = await Promise.all([
    businesses().eq("status", "pending"),
    businesses().eq("status", "approved"),
    businesses().eq("status", "suspended"),
    jobs().eq("status", "open"),
    jobs().gte("created_at", weekAgo),
    db.from("profiles").select("id", { count: "exact", head: true }),
    db.from("categories").select("slug", { count: "exact", head: true }).eq("active", true),
    db.from("businesses").select(OWN_BUSINESS_COLUMNS).eq("status", "pending").order("created_at").limit(20),
    db.from("jobs").select(JOB_LIST_COLUMNS).order("created_at", { ascending: false }).limit(6),
  ]);
  const what = "Couldn't load the overview";
  return {
    counts: {
      pending: total(pending, what),
      approved: total(approved, what),
      suspended: total(suspended, what),
      open: total(open, what),
      week: total(week, what),
      accounts: total(accounts, what),
      services: total(services, what),
    },
    waiting: await withOwnerEmails(db, rows<OwnBusinessRow>(waiting, what)),
    latest: await toJobRows(db, rows<JobListRow>(latest, what)),
  };
}
