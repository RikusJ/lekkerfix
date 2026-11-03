import "server-only";
import { isHours, localDay } from "@/lib/appointments";
import { getService } from "@/lib/data";
import { isPriceType } from "@/lib/prices";
import type { Catalog, OwnBusiness, OwnListing, PriceType } from "@/lib/types";
import { readAppointment, readEstimateInput } from "./appointment-form";
import { checked, int, text, type Fields } from "./form";

// Form values and form checks for the business dashboard (src/app/business).
// The checks also read the app's JSON (src/app/api/v1). Listings themselves
// are read and changed in listings.ts.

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
    address: business.address,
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

// Reads and checks the add or edit service form, or the app's ListingInput.
export function readListingFields(form: Fields, catalog: Catalog) {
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
    errors.price = "Add a price in Rand, or choose No set price.";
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

// Reads and checks the accept form, or the app's AcceptInput: the estimate
// of when the business can do it, and a message. App builds from before
// estimates send a day and time instead: that day becomes the estimate and
// the time its appointment.
export function readAcceptInput(form: Fields) {
  if (!text(form, "start", 10) && text(form, "date", 10) && text(form, "time", 5)) {
    const errors: Record<string, string> = {};
    const startsAt = readAppointment(form, errors);
    const hours = Number(text(form, "hours", 4));
    return {
      estimate: startsAt ? { start: localDay(startsAt), end: null, part: "any" as const } : null,
      appointment: startsAt ? { startsAt, hours: isHours(hours) ? hours : null } : null,
      message: text(form, "message", 2000),
      errors,
    };
  }
  const { estimate, message, errors } = readEstimateInput(form);
  return { estimate, appointment: null, message, errors };
}
