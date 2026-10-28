import "server-only";
import { createSecretClient } from "@/lib/supabase/server";
import { MAX_COMPLAINT_PHOTOS, isComplaintReason } from "@/lib/complaints";
import type { ComplaintReason } from "@/lib/types";
import { isUuid } from "./jobs";
import * as notify from "./notify";

// Complaints: a customer tells the LekkerFix team that the business their
// request was with didn't do what it should. One per request, by its private
// link, once a business has it. Admins read them all and resolve them with
// a note the customer sees. The business itself doesn't see them: the team
// decides what to do.

const MAX_PHOTOS = MAX_COMPLAINT_PHOTOS;
const MAX_PHOTO_CHARS = 400_000;
const PHOTO = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

function fail(what: string, error: { message: string }): never {
  throw new Error(`${what}: ${error.message}`);
}

export type ComplaintInput = Record<string, unknown>;

// What's wrong with a complaint as typed, keyed by field, or null.
export function checkComplaint(input: ComplaintInput) {
  const fields: Record<string, string> = {};
  const details = typeof input.details === "string" ? input.details.trim().slice(0, 2000) : "";
  const photos = Array.isArray(input.photos) ? (input.photos as unknown[]) : [];
  if (!isComplaintReason(input.reason)) fields.reason = "Choose what went wrong.";
  if (details.length < 10) fields.details = "Tell us what happened, in a sentence or two.";
  if (photos.length > MAX_PHOTOS) fields.photos = `Add up to ${MAX_PHOTOS} photos.`;
  else if (!photos.every((p) => typeof p === "string" && p.length <= MAX_PHOTO_CHARS && PHOTO.test(p))) {
    fields.photos = "One of the photos is too big or isn't a JPG or PNG. Remove it and try again.";
  }
  return Object.keys(fields).length
    ? { fields }
    : { complaint: { reason: input.reason as ComplaintReason, details, photos: photos as string[] } };
}

export type LogComplaintResult = "logged" | "exists" | "no-business";

// Logs the complaint about the business the request is with now (or was
// booked with, if it cancelled).
export async function logComplaint(
  jobId: string,
  complaint: { reason: ComplaintReason; details: string; photos: string[] },
): Promise<LogComplaintResult> {
  if (!isUuid(jobId)) return "no-business";
  const db = createSecretClient();
  const { data, error } = await db.from("jobs").select("id, business_id, businesses (name)").eq("id", jobId).maybeSingle();
  if (error) fail("Couldn't load the request", error);
  const job = data as unknown as { id: string; business_id: string | null; businesses: { name: string } | null } | null;
  if (!job?.business_id || !job.businesses) return "no-business";
  const inserted = await db
    .from("complaints")
    .insert({
      job_id: jobId,
      business_id: job.business_id,
      business_name: job.businesses.name.slice(0, 80),
      reason: complaint.reason,
      details: complaint.details,
    })
    .select("id, number")
    .single();
  if (inserted.error) {
    if (inserted.error.code === "23505") return "exists";
    fail("Couldn't save the complaint", inserted.error);
  }
  const row = inserted.data as { id: string; number: number };
  if (complaint.photos.length) {
    const photos = await db
      .from("complaint_photos")
      .insert(complaint.photos.map((data_url, position) => ({ complaint_id: row.id, position, data_url })));
    // The complaint matters more than its photos: keep it either way.
    if (photos.error) console.error(`Couldn't save photos for complaint ${row.id}: ${photos.error.message}`);
  }
  notify.complaintLogged(jobId, row.number, job.businesses.name);
  return "logged";
}

// --- For admins -----------------------------------------------------------------------

export type AdminComplaint = {
  id: string;
  number: number;
  jobId: string;
  jobNumber: number;
  jobTitle: string;
  customerName: string;
  customerPhone: string;
  business: { id: string; name: string; slug: string | null; phone: string } | null;
  businessName: string;
  reason: ComplaintReason;
  details: string;
  photos: string[];
  status: "open" | "resolved";
  note: string;
  createdAt: string;
  resolvedAt: string | null;
};

type AdminRow = {
  id: string;
  number: number;
  job_id: string;
  business_id: string | null;
  business_name: string;
  reason: ComplaintReason;
  details: string;
  status: "open" | "resolved";
  admin_note: string;
  created_at: string;
  resolved_at: string | null;
  jobs: { number: number; title: string; customer_name: string; customer_phone: string } | null;
  businesses: { id: string; name: string; slug: string; phone: string } | null;
};

const ADMIN_COLUMNS =
  "id, number, job_id, business_id, business_name, reason, details, status, admin_note, created_at, resolved_at, jobs (number, title, customer_name, customer_phone), businesses (id, name, slug, phone)";

function toAdmin(row: AdminRow, photos: string[]): AdminComplaint {
  return {
    id: row.id,
    number: row.number,
    jobId: row.job_id,
    jobNumber: row.jobs?.number ?? 0,
    jobTitle: row.jobs?.title ?? "",
    customerName: row.jobs?.customer_name ?? "",
    customerPhone: row.jobs?.customer_phone ?? "",
    business: row.businesses
      ? { id: row.businesses.id, name: row.businesses.name, slug: row.businesses.slug, phone: row.businesses.phone }
      : null,
    businessName: row.business_name,
    reason: row.reason,
    details: row.details,
    photos,
    status: row.status,
    note: row.admin_note,
    createdAt: row.created_at,
    resolvedAt: row.resolved_at,
  };
}

// Open complaints first, then the latest resolved ones.
export async function adminComplaints(): Promise<AdminComplaint[]> {
  const db = createSecretClient();
  const [open, resolved] = await Promise.all([
    db.from("complaints").select(ADMIN_COLUMNS).eq("status", "open").order("created_at").limit(200),
    db.from("complaints").select(ADMIN_COLUMNS).eq("status", "resolved").order("resolved_at", { ascending: false }).limit(50),
  ]);
  if (open.error) fail("Couldn't load complaints", open.error);
  if (resolved.error) fail("Couldn't load complaints", resolved.error);
  const rows = [...(open.data as unknown as AdminRow[]), ...(resolved.data as unknown as AdminRow[])];
  const photos = new Map<string, string[]>();
  if (rows.length) {
    const found = await db
      .from("complaint_photos")
      .select("complaint_id, data_url")
      .in("complaint_id", rows.map((r) => r.id))
      .order("position");
    if (found.error) fail("Couldn't load complaint photos", found.error);
    for (const p of found.data as { complaint_id: string; data_url: string }[]) {
      photos.set(p.complaint_id, [...(photos.get(p.complaint_id) ?? []), p.data_url]);
    }
  }
  return rows.map((r) => toAdmin(r, photos.get(r.id) ?? []));
}

export async function openComplaintCount() {
  const db = createSecretClient();
  const { count, error } = await db.from("complaints").select("id", { count: "exact", head: true }).eq("status", "open");
  if (error) fail("Couldn't count complaints", error);
  return count ?? 0;
}

// Marks a complaint resolved, with what the team did. The customer is told.
export async function resolveComplaint(id: string, note: string) {
  if (!isUuid(id)) return false;
  const db = createSecretClient();
  const { data, error } = await db
    .from("complaints")
    .update({ status: "resolved", admin_note: note, resolved_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "open")
    .select("job_id, number");
  if (error) fail("Couldn't resolve the complaint", error);
  const row = (data as { job_id: string; number: number }[] | null)?.[0];
  if (!row) return false;
  notify.complaintResolved(row.job_id, row.number, note);
  return true;
}
