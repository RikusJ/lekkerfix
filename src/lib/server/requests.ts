import "server-only";
import type { RequestInput } from "@/lib/api/contract";
import { getBusiness, getService, offers } from "@/lib/data";
import { isFrequency, isUrgency, timeframeOptions, timeWindows, urgencyOptions } from "@/lib/jobs";
import { locationFromText } from "@/lib/places";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { Urgency, VisitFrequency } from "@/lib/types";
import { getCatalog } from "./catalog";
import { rememberRequestDetails } from "./customers";
import { MAX_MESSAGE, bookableListing, chooseBusiness, createJob, isUuid, type NewJob } from "./jobs";
import { EMAIL } from "./form";
import { TOO_MANY_REQUESTS, overLimit } from "./rate-limit";

// A customer's new request, from the website's form or the app, to the one
// business they chose. Everything is checked again here: both run on the
// customer's device, so none of it can be trusted as is. Nobody needs an
// account to send one.

const MAX_PHOTOS = 6;
const MAX_PHOTO_CHARS = 400_000;
const PHOTO = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

function clean(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function coordinate(value: unknown, limit: number) {
  return typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= limit ? value : undefined;
}

// The first sentence of what they wrote, as a title for the request.
function firstSentence(text: string) {
  const first = text.trim().split("\n")[0] ?? "";
  const line = (first.match(/^[^.!?]+/)?.[0] ?? first).trim();
  return line.length > 70 ? `${line.slice(0, 67).trimEnd()}...` : line;
}

// Today in the launch city (UTC+2), or that many days later, as YYYY-MM-DD.
function localDay(daysLater = 0) {
  return new Date(Date.now() + 2 * 60 * 60 * 1000 + daysLater * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// A real day written as YYYY-MM-DD (not 2026-02-31).
function isDay(value: string) {
  const day = new Date(`${value}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === value;
}

// The new request's id, or what to tell the customer, with the HTTP status
// the app's API answers with.
export type CreateRequestResult = { id: string } | { error: string; status: 400 | 429 | 500 | 503 };

// `customerId` saves the request to a signed-in customer's account too
// (customerIdOf in ./auth gives it, or null for everyone else). The limits
// are the same either way.
export async function createRequest(input: RequestInput, customerId: string | null = null): Promise<CreateRequestResult> {
  const invalid = (error: string) => ({ error, status: 400 as const });
  if (!isSupabaseConfigured()) {
    return { error: "Requests can't be sent yet: Supabase still needs to be connected (see README.md).", status: 503 };
  }
  const catalog = await getCatalog();
  const service = getService(catalog, clean(input.service, 60));
  if (!service) return invalid("Choose a service first.");

  // A listing must still be on offer, from a listed business, for this service.
  const listingId = clean(input.listing, 40);
  const listing = listingId ? await bookableListing(listingId) : null;
  const listingBusiness = listing ? catalog.businesses.find((b) => b.id === listing.businessId) : undefined;
  if (listingId && (!listing || !listingBusiness || listing.service !== service.slug)) {
    return invalid("That service is no longer listed. Go back and choose another, or describe what you need.");
  }
  const asked = listingBusiness ?? getBusiness(catalog, clean(input.pro, 80));
  const business = asked && offers(asked, service.slug) ? asked : undefined;
  if (!business) {
    return invalid(
      asked
        ? `${asked.name} doesn't offer ${service.name.toLowerCase()} any more. Choose another business.`
        : "Choose the business to send your request to.",
    );
  }

  const problem = clean(input.problem, 120);
  const description = clean(input.description, 4000);
  const chosen = problem && !/^something else/i.test(problem) ? problem : "";
  const title = (listing?.name ?? (chosen || firstSentence(description))).slice(0, 120);
  if (!title) return invalid("Tell us a little about what you need.");

  let urgency: Urgency | null = null;
  let timeWindow = "";
  let visit: NewJob["visit"] = null;
  let preferredDate: string | null = null;
  if (service.booking === "visit") {
    const v = input.visit;
    const frequency = v?.frequency;
    const date = clean(v?.date, 10);
    const hours = typeof v?.hours === "number" && Number.isFinite(v.hours) ? Math.round(v.hours * 2) / 2 : 0;
    if (!isFrequency(frequency) || !isDay(date) || hours <= 0 || hours > 24) {
      return invalid("Choose when they should come.");
    }
    if (date < localDay()) return invalid("Pick a date from today onwards.");
    if (date > localDay(365)) return invalid("Pick a date within the next year.");
    visit = { frequency: frequency as VisitFrequency, date, hours };
    preferredDate = date;
  } else {
    const choices = service.booking === "quote" ? timeframeOptions : urgencyOptions;
    const wanted = input.urgency;
    if (!isUrgency(wanted) || !choices.some((u) => u.value === wanted)) return invalid("Choose how soon you need it.");
    if (wanted === "emergency" && !service.emergency) return invalid("This service doesn't take emergency call-outs.");
    urgency = wanted;
    const window = clean(input.timeWindow, 60);
    timeWindow = urgency === "emergency" ? "" : timeWindows.includes(window) ? window : timeWindows[1];
    // The day they'd like, when they chose one (not for emergencies). A
    // wish for the business to see, not an appointment.
    const day = clean(input.preferredDate, 10);
    if (day && urgency !== "emergency") {
      if (!isDay(day) || day < localDay()) return invalid("Pick a day from today onwards.");
      if (day > localDay(365)) return invalid("Pick a day within the next year.");
      preferredDate = day;
    }
  }

  const label = clean(input.location?.label, 200);
  const lat = coordinate(input.location?.lat, 90);
  const lng = coordinate(input.location?.lng, 180);
  const location = lat !== undefined && lng !== undefined ? { label, lat, lng } : (locationFromText(label) ?? { label });
  const address = clean(input.address, 200);
  const name = clean(input.name, 80);
  const phone = clean(input.phone, 30);
  const email = clean(input.email, 200).toLowerCase();
  if (!label) return invalid("Add your suburb or area.");
  if (!address) return invalid("Add your street address. Only the business you choose sees it.");
  if (!name) return invalid("Add your name.");
  if (phone.replace(/\D/g, "").length < 9) return invalid("Add a mobile number the business can reach you on.");
  if (email && !EMAIL.test(email)) return invalid("Check your email address, or leave it empty.");

  // The website and the app shrink photos before sending them, so one that
  // is too big or not a picture means something went wrong on the way.
  const photos = Array.isArray(input.photos) ? (input.photos as unknown[]) : [];
  const usable = (p: unknown): p is string => typeof p === "string" && p.length <= MAX_PHOTO_CHARS && PHOTO.test(p);
  if (photos.length > MAX_PHOTOS) return invalid(`Add up to ${MAX_PHOTOS} photos.`);
  if (!photos.every(usable)) return invalid("One of the photos is too big or isn't a JPG or PNG. Remove it and try again.");

  const key = clean(input.key, 40).toLowerCase();
  if (key && !isUuid(key)) return invalid("Something went wrong on the way. Please try again.");

  if ((await overLimit("request")) || (await overLimit("phone", phone))) return { error: TOO_MANY_REQUESTS, status: 429 };

  try {
    const id = await createJob({
      category: service.slug,
      title,
      problem: chosen,
      // A one-line description already is the title.
      description: description === title ? "" : description,
      listing: listing
        ? {
            id: listing.id,
            businessId: listing.businessId,
            name: listing.name,
            price: listing.price,
            priceType: listing.priceType,
            duration: listing.duration,
          }
        : null,
      businessId: business.id,
      urgency,
      timeWindow,
      visit,
      preferredDate,
      location,
      address,
      accessNotes: clean(input.accessNotes, 400),
      name,
      phone,
      email,
      photos,
      clientKey: key || null,
      customerId,
    });
    if (customerId) {
      // Nice to have, so never a reason to fail the request.
      await rememberRequestDetails(customerId, { phone, address, location }).catch((error) => console.error(error));
    }
    return { id };
  } catch (error) {
    console.error(error);
    return { error: "We couldn't send your request. Please try again in a moment.", status: 500 };
  }
}

// --- After sending -------------------------------------------------------------

// Sends an open request to another business the customer chose (by its
// slug), with one of its listings for this service if they picked one.
// Null once done, or what to tell the customer.
export async function chooseRequestBusiness(
  jobId: string,
  slug: unknown,
  listingId: unknown,
): Promise<{ error: string; status: 400 | 409 } | null> {
  const catalog = await getCatalog();
  const business = getBusiness(catalog, clean(slug, 80));
  if (!business) return { error: "That business isn't on LekkerFix any more. Choose another.", status: 400 };
  const listing = listingId ? catalog.listings.find((l) => l.id === listingId && l.businessId === business.id) : undefined;
  if (listingId && !listing) return { error: "That service is no longer listed. Choose another.", status: 400 };
  const problem = await chooseBusiness(jobId, business, listing ?? null);
  if (problem === "closed") return { error: "This request is no longer open.", status: 409 };
  if (problem === "gone") return { error: `${business.name} doesn't offer this service. Choose another business.`, status: 400 };
  if (problem === "declined") return { error: `${business.name} can't take this request. Choose another business.`, status: 400 };
  return null;
}

// A message as typed: its text, or what's wrong with it.
export function readMessage(value: unknown) {
  const body = typeof value === "string" ? value.trim().slice(0, MAX_MESSAGE) : "";
  return body ? { ok: true as const, body } : { ok: false as const, error: "Write your message first." };
}

// A review as typed: 1 to 5 stars and an optional few words.
export function readReview(rating: unknown, body: unknown) {
  const stars = typeof rating === "number" ? rating : Number(typeof rating === "string" ? rating : NaN);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return { ok: false as const, error: "Choose from 1 to 5 stars." };
  return { ok: true as const, rating: stars, body: clean(body, 1000) };
}
