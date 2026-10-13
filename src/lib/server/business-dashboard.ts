import "server-only";
import { getService } from "@/lib/data";
import { isPriceType, isQuoteType } from "@/lib/prices";
import { createUserClient } from "@/lib/supabase/server";
import type { Catalog, OwnBusiness, OwnListing, PriceType, QuoteType } from "@/lib/types";
import { OWN_LISTING_COLUMNS, toOwnListing } from "./businesses";
import type { ListingRow } from "./catalog";
import { checked, int, text } from "./form";
import type { QuoteInput } from "./jobs";

// Data and form checks for the business dashboard (src/app/business).

// Enough for a full price list, small enough to keep pages quick.
export const MAX_LISTINGS = 30;

type OwnListingRow = ListingRow & { active: boolean; position: number };

// Every listing of the signed-in owner's business, hidden ones included.
// Runs as the owner, so row level security applies.
export async function ownListings(businessId: string): Promise<OwnListing[]> {
  const db = await createUserClient();
  const { data, error } = await db
    .from("listings")
    .select(OWN_LISTING_COLUMNS)
    .eq("business_id", businessId)
    .order("position")
    .order("created_at");
  if (error) throw new Error(`Couldn't load your services: ${error.message}`);
  return ((data ?? []) as unknown as OwnListingRow[]).map(toOwnListing);
}

export async function ownListing(businessId: string, id: string): Promise<OwnListing | null> {
  const db = await createUserClient();
  const { data, error } = await db
    .from("listings")
    .select(OWN_LISTING_COLUMNS)
    .eq("business_id", businessId)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Couldn't load this service: ${error.message}`);
  return data ? toOwnListing(data as unknown as OwnListingRow) : null;
}

// A business's details as form values, named like the form's fields.
export function businessValues(business: OwnBusiness): Record<string, string> {
  return {
    name: business.name,
    contactName: business.contactName,
    phone: business.phone,
    email: business.email,
    service: business.service,
    bio: business.bio,
    baseLabel: business.base,
    baseLat: business.lat === null ? "" : String(business.lat),
    baseLng: business.lng === null ? "" : String(business.lng),
    radiusKm: String(business.radiusKm),
    yearsExperience: business.yearsExperience === null ? "" : String(business.yearsExperience),
    languages: business.languages.join(", "),
    licence: business.licence,
    insuredFor: business.insuredFor,
    emergency: business.emergency ? "on" : "",
  };
}

export function listingValues(listing: OwnListing): Record<string, string> {
  return {
    service: listing.service,
    name: listing.name,
    description: listing.description,
    priceType: listing.priceType,
    price: listing.price === null ? "" : String(listing.price),
    duration: listing.duration,
    active: listing.active ? "on" : "",
  };
}

export type ListingFields = {
  category: string;
  name: string;
  description: string;
  price_type: PriceType;
  price: number | null;
  duration: string;
  active: boolean;
};

// Reads and checks the add or edit service form.
export function readListingFields(form: FormData, catalog: Catalog) {
  const errors: Record<string, string> = {};
  const category = text(form, "service", 60);
  const name = text(form, "name", 80);
  const type = text(form, "priceType", 20);
  const priceType: PriceType = isPriceType(type) ? type : "quote";
  const price = priceType === "quote" ? null : int(form, "price", { min: 0, max: 10_000_000 });

  if (!getService(catalog, category)) errors.service = "Choose the kind of service this is.";
  if (name.length < 2) errors.name = "Give this service a short name.";
  if (!isPriceType(type)) errors.priceType = "Choose how you charge for it.";
  else if (priceType !== "quote" && (price === null || price < 1)) {
    errors.price = "Add a price in Rand, or choose Quote only.";
  }

  const fields: ListingFields = {
    category,
    name,
    description: text(form, "description", 600),
    price_type: priceType,
    price,
    duration: text(form, "duration", 60),
    active: checked(form, "active"),
  };
  return { fields, errors };
}

// Reads and checks the quote form.
export function readQuoteInput(form: FormData) {
  const errors: Record<string, string> = {};
  const type = text(form, "priceType", 20);
  const priceType: QuoteType = isQuoteType(type) ? type : "fixed";
  const price = int(form, "price", { min: 0, max: 10_000_000 });
  let priceMax = priceType === "estimate" ? int(form, "priceMax", { min: 0, max: 10_000_000 }) : null;

  if (!isQuoteType(type)) errors.priceType = "Choose the kind of price you're giving.";
  // A free call-out is fine; anything else needs a price.
  if (price === null || (price < 1 && priceType !== "callout")) errors.price = "Add your price in Rand.";
  if (price !== null && priceMax !== null) {
    if (priceMax < price) errors.priceMax = "The top of the range can't be less than the starting price.";
    else if (priceMax === price) priceMax = null;
  }

  const input: QuoteInput = {
    priceType,
    price: price ?? 0,
    priceMax,
    message: text(form, "message", 2000),
    available: text(form, "available", 120),
  };
  return { input, errors };
}
