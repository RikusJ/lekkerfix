import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { OwnListing } from "@/lib/types";
import type { ListingFields } from "./business-dashboard";
import { OWN_LISTING_COLUMNS, toOwnListing, type OwnListingRow } from "./businesses";
import { isUuid } from "./jobs";

// A business's own services (listings), read and changed as its owner: the
// website passes the cookie session's client and the app's API the access
// token's, so row level security applies either way. Every query also
// filters on the business id.

// Enough for a full price list, small enough to keep pages quick.
export const MAX_LISTINGS = 30;

export const LISTING_NOT_FOUND = "We can't find this service. It may have been deleted.";
export const LISTINGS_FULL = `You can list up to ${MAX_LISTINGS} services. Delete one you no longer offer to add this one.`;

// Why a change didn't happen: "missing" when the listing isn't this
// business's (or is already gone), "full" at MAX_LISTINGS, or "failed" with
// Supabase's message, which the website's forms show and the API only logs.
export type ListingProblem = { problem: "missing" } | { problem: "full" } | { problem: "failed"; message: string };

const missing: ListingProblem = { problem: "missing" };

function failed(error: { message: string }): ListingProblem {
  return { problem: "failed", message: error.message };
}

function toListings(data: unknown) {
  return ((data ?? []) as OwnListingRow[]).map(toOwnListing);
}

// Every listing of the business, hidden ones included, in the owner's order.
export async function ownListings(db: SupabaseClient, businessId: string): Promise<OwnListing[]> {
  const { data, error } = await db
    .from("listings")
    .select(OWN_LISTING_COLUMNS)
    .eq("business_id", businessId)
    .order("position")
    .order("created_at");
  if (error) throw new Error(`Couldn't load your services: ${error.message}`);
  return toListings(data);
}

export async function ownListing(db: SupabaseClient, businessId: string, id: string): Promise<OwnListing | null> {
  if (!isUuid(id)) return null;
  const { data, error } = await db
    .from("listings")
    .select(OWN_LISTING_COLUMNS)
    .eq("business_id", businessId)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Couldn't load this service: ${error.message}`);
  return data ? toOwnListing(data as unknown as OwnListingRow) : null;
}

// Adds a service at the end of the list, up to MAX_LISTINGS.
export async function createListing(
  db: SupabaseClient,
  businessId: string,
  fields: ListingFields,
): Promise<{ listing: OwnListing } | ListingProblem> {
  const { data, error } = await db.from("listings").select("position").eq("business_id", businessId);
  if (error) return failed(error);
  const rows = (data ?? []) as { position: number }[];
  if (rows.length >= MAX_LISTINGS) return { problem: "full" };
  const position = rows.reduce((max, r) => Math.max(max, r.position + 1), 0);
  const { data: created, error: insertError } = await db
    .from("listings")
    .insert({ ...fields, business_id: businessId, position })
    .select(OWN_LISTING_COLUMNS);
  if (insertError) return failed(insertError);
  const [listing] = toListings(created);
  return listing ? { listing } : failed({ message: "The new service couldn't be read back." });
}

// Saves an edited service. Without `active`, it stays shown or hidden as it was.
export async function updateListing(
  db: SupabaseClient,
  businessId: string,
  id: string,
  fields: Omit<ListingFields, "active"> & { active?: boolean },
): Promise<{ listing: OwnListing } | ListingProblem> {
  if (!isUuid(id)) return missing;
  const { data, error } = await db
    .from("listings")
    .update(fields)
    .eq("id", id)
    .eq("business_id", businessId)
    .select(OWN_LISTING_COLUMNS);
  if (error) return failed(error);
  const [listing] = toListings(data);
  return listing ? { listing } : missing;
}

// Shows a service on the site or hides it.
export async function setListingActive(
  db: SupabaseClient,
  businessId: string,
  id: string,
  active: boolean,
): Promise<{ listing: OwnListing } | ListingProblem> {
  if (!isUuid(id)) return missing;
  const { data, error } = await db
    .from("listings")
    .update({ active })
    .eq("id", id)
    .eq("business_id", businessId)
    .select(OWN_LISTING_COLUMNS);
  if (error) return failed(error);
  const [listing] = toListings(data);
  return listing ? { listing } : missing;
}

// Moves a service one place up or down. Null when it's done, or already
// first or last.
export async function moveListing(
  db: SupabaseClient,
  businessId: string,
  id: string,
  direction: "up" | "down",
): Promise<ListingProblem | null> {
  if (!isUuid(id)) return missing;
  const { data, error } = await db
    .from("listings")
    .select("id, position")
    .eq("business_id", businessId)
    .order("position")
    .order("created_at");
  if (error) return failed(error);
  const rows = (data ?? []) as { id: string; position: number }[];
  const from = rows.findIndex((r) => r.id === id);
  if (from < 0) return missing;
  const to = direction === "up" ? from - 1 : from + 1;
  if (to < 0 || to >= rows.length) return null;

  // Swap the two, then number the whole list 0, 1, 2... so it stays in order.
  [rows[from], rows[to]] = [rows[to], rows[from]];
  const changed = rows.flatMap((row, position) => (row.position === position ? [] : [{ id: row.id, position }]));
  const results = await Promise.all(
    changed.map((row) =>
      db.from("listings").update({ position: row.position }).eq("id", row.id).eq("business_id", businessId),
    ),
  );
  const updateError = results.find((r) => r.error)?.error;
  return updateError ? failed(updateError) : null;
}

// Requests that booked it keep their own copy of the name and price.
export async function deleteListing(db: SupabaseClient, businessId: string, id: string): Promise<ListingProblem | null> {
  if (!isUuid(id)) return missing;
  const { data, error } = await db.from("listings").delete().eq("id", id).eq("business_id", businessId).select("id");
  if (error) return failed(error);
  return data?.length ? null : missing;
}
