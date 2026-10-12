"use server";

import { redirect } from "next/navigation";
import { getBusiness, getService, offers } from "@/lib/data";
import { isFrequency, isUrgency, timeframeOptions, timeWindows, urgencyOptions } from "@/lib/jobs";
import { locationFromText } from "@/lib/places";
import { getCatalog } from "@/lib/server/catalog";
import { bookableListing, createJob, type NewJob } from "@/lib/server/jobs";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { Urgency, VisitFrequency } from "@/lib/types";

// What the request form sends. Everything is checked again here: the form
// runs in the browser, so none of it can be trusted as is.
export type RequestInput = {
  service: string;
  listing?: string;
  pro?: string;
  problem: string;
  description: string;
  photos: string[];
  urgency?: string;
  timeWindow?: string;
  visit?: { frequency: string; date: string; hours: number };
  location: { label: string; lat?: number; lng?: number };
  address: string;
  accessNotes: string;
  name: string;
  phone: string;
};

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

// Today in the launch city (UTC+2), as YYYY-MM-DD.
function localToday() {
  return new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export async function submitRequest(input: RequestInput): Promise<{ error: string }> {
  if (!isSupabaseConfigured()) {
    return { error: "Requests can't be sent yet: Supabase still needs to be connected (see README.md)." };
  }
  const catalog = await getCatalog();
  const service = getService(catalog, clean(input.service, 60));
  if (!service) return { error: "Choose a service first." };

  // A listing must still be on offer, from a listed business, for this service.
  const listingId = clean(input.listing, 40);
  const listing = listingId ? await bookableListing(listingId) : null;
  const listingBusiness = listing ? catalog.businesses.find((b) => b.id === listing.businessId) : undefined;
  if (listingId && (!listing || !listingBusiness || listing.service !== service.slug)) {
    return { error: "That service is no longer listed. Go back and choose another, or describe what you need." };
  }
  const asked = listingBusiness ?? getBusiness(catalog, clean(input.pro, 80));
  const business = asked && offers(asked, service.slug) ? asked : undefined;

  const problem = clean(input.problem, 120);
  const description = clean(input.description, 4000);
  const chosen = problem && !/^something else/i.test(problem) ? problem : "";
  const title = (listing?.name ?? (chosen || firstSentence(description))).slice(0, 120);
  if (!title) return { error: "Tell us a little about what you need." };

  let urgency: Urgency | null = null;
  let timeWindow = "";
  let visit: NewJob["visit"] = null;
  if (service.booking === "visit") {
    const v = input.visit;
    const frequency = v?.frequency;
    const date = clean(v?.date, 10);
    const hours = typeof v?.hours === "number" && Number.isFinite(v.hours) ? Math.round(v.hours * 2) / 2 : 0;
    if (!isFrequency(frequency) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || hours <= 0 || hours > 24) {
      return { error: "Choose when they should come." };
    }
    if (date < localToday()) return { error: "Pick a date from today onwards." };
    visit = { frequency: frequency as VisitFrequency, date, hours };
  } else {
    const choices = service.booking === "quote" ? timeframeOptions : urgencyOptions;
    const wanted = input.urgency;
    if (!isUrgency(wanted) || !choices.some((u) => u.value === wanted)) return { error: "Choose how soon you need it." };
    if (wanted === "emergency" && !service.emergency) return { error: "This service doesn't take emergency call-outs." };
    urgency = wanted;
    const window = clean(input.timeWindow, 60);
    timeWindow = urgency === "emergency" ? "" : timeWindows.includes(window) ? window : timeWindows[1];
  }

  const label = clean(input.location?.label, 200);
  const lat = coordinate(input.location?.lat, 90);
  const lng = coordinate(input.location?.lng, 180);
  const location = lat !== undefined && lng !== undefined ? { label, lat, lng } : (locationFromText(label) ?? { label });
  const address = clean(input.address, 200);
  const name = clean(input.name, 80);
  const phone = clean(input.phone, 30);
  if (!label) return { error: "Add your suburb or area." };
  if (!address) return { error: "Add your street address. Only the pro you book sees it." };
  if (!name) return { error: "Add your name." };
  if (phone.replace(/\D/g, "").length < 9) return { error: "Add a mobile number the pro can reach you on." };

  const photos = (Array.isArray(input.photos) ? input.photos : [])
    .slice(0, MAX_PHOTOS)
    .filter((p): p is string => typeof p === "string" && p.length <= MAX_PHOTO_CHARS && PHOTO.test(p));

  let id: string;
  try {
    id = await createJob({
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
      businessId: business?.id ?? null,
      urgency,
      timeWindow,
      visit,
      location,
      address,
      accessNotes: clean(input.accessNotes, 400),
      name,
      phone,
      photos,
    });
  } catch (error) {
    console.error(error);
    return { error: "We couldn't send your request. Please try again in a moment." };
  }
  redirect(`/jobs/${id}?new=1`);
}
