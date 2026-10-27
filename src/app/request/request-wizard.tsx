"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition, type ReactNode, type RefObject } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Camera, Check, ChevronRight, CircleAlert, Info, MapPin, Send, Siren, X } from "lucide-react";
import type { RequestInput } from "@/lib/api/contract";
import {
  businessOf,
  getBusiness,
  getListing,
  getService,
  groups,
  offers,
  pricesFor,
  proNoun,
  servicesInGroup,
  type Business,
  type Catalog,
  type Listing,
  type Service,
} from "@/lib/data";
import {
  frequencyOptions,
  hoursFromDuration,
  hoursText,
  isoDay,
  timeframeOptions,
  timeWindows,
  urgencyOptions,
  visitHourOptions,
  whenText,
} from "@/lib/jobs";
import { formatMoney, site } from "@/lib/config";
import { normalize } from "@/lib/fuzzy";
import { getPlace, locationFromText, placeAt, resolvePlace } from "@/lib/places";
import { listingPrice } from "@/lib/prices";
import { matchServices } from "@/lib/search";
import { readLocation } from "@/lib/urls";
import type { CustomerPrefill, LocationValue, Urgency, VisitFrequency } from "@/lib/types";
import { useCatalog } from "@/components/catalog-provider";
import { focusQuietly } from "@/components/combobox";
import { Field, FormMessage } from "@/components/form";
import { ServiceIcon, ServiceIconDisc } from "@/components/service-icon";
import { ServiceSearch, type ServiceSearchValue } from "@/components/service-search";
import { BusinessChoice, type ChosenBusiness } from "@/components/business-choice";
import { LocationInput } from "@/components/location-input";
import { Button, Chip, Notice, TrustLine } from "@/components/ui";
import { shrinkPhoto } from "@/lib/shrink-photo";
import { submitRequest } from "./actions";

// One question per step. Each step's Continue button names the next one.
const steps = ["Service", "Details", "When", "Where", "Choose", "Check"] as const;
const CHOOSE = 4;
const CHECK = steps.length - 1;

type Draft = {
  service: string;
  problem: string;
  listingId?: string; // a business's listing being booked
  description: string;
  photos: string[];
  urgency: Urgency;
  timeWindow: string;
  frequency: VisitFrequency;
  date: string;
  hours: number;
  location: LocationValue;
  address: string;
  accessNotes: string;
  name: string;
  phone: string;
  email: string;
  preferredPro?: string; // the chosen business's slug
};

// What a step can be missing, and the id of the box to fix it in. The
// order is the order on screen, so focus goes to the first problem.
const fieldIds = {
  service: "request-what",
  details: "request-details",
  date: "request-date",
  where: "request-where",
  address: "request-address",
  name: "request-name",
  phone: "request-phone",
  email: "request-email",
  business: "request-choose",
} as const;
type Problems = Partial<Record<keyof typeof fieldIds, string>>;

// What the "Tell the pro more" box asks for, per service where it helps.
const detailHints: Record<string, string> = {
  "domestic-workers": "How many bedrooms and bathrooms, what to focus on, pets, and whether you need laundry or ironing.",
  "deep-cleaning": "Size of the home, which rooms, and whether it's empty or furnished.",
  "carpet-upholstery": "Rooms of carpet, rugs or couches, and any stains to look at.",
  "window-cleaning": "Roughly how many windows, single or double storey, and any hard-to-reach glass.",
  "pest-control": "What you've seen, where, and for how long.",
  "garden-services": "Size of the garden, lawn, beds and hedges, and how much green waste there usually is.",
  "pool-services": "Pool size, the state it's in now, and your pump and filter type if you know it.",
  "tv-installation": "TV size, the wall type (brick or drywall) and whether you want the cables hidden.",
  "nannies-carers": "Ages of the children, or the needs of the person you care for, plus routines, allergies or medical needs.",
  "pet-care": "What pets you have, their temperament, and whether they need walks, feeding or grooming.",
  "odd-jobs": "What needs doing, roughly how long it might take, and anything to bring, buy or collect.",
};

// Where free text goes when it matches no service: odd-job pros take on
// anything, so every need can still be posted.
const CATCH_ALL = "odd-jobs";

const bookingHints = {
  callout: "When did it start? Where is it? Anything you've already tried?",
  visit: "Size of your home, what to focus on, pets, and anything else they should know.",
  quote: "Rough sizes, what you have in mind, and anything that makes access tricky.",
};

const detailExamples = {
  callout: "For example: water drips from under the kitchen sink",
  visit: "For example: 2 bedrooms, 1 bathroom and a friendly dog",
  quote: "For example: paint two bedrooms, about 4 by 4 metres each",
};

const MAX_PHOTOS = 6;

const photoHints = {
  callout: "Photos help them see the problem and bring the right parts.",
  visit: "Photos of the space help them plan the time.",
  quote: "Photos help them understand the job, sometimes without a site visit.",
};

function urgencyChoices(service: Service | undefined) {
  if (service?.booking === "quote") return timeframeOptions;
  return urgencyOptions.filter((u) => u.value !== "emergency" || !service || service.emergency);
}

function fitUrgency(service: Service | undefined, wanted: string | null | undefined): Urgency {
  const match = urgencyChoices(service).find((u) => u.value === wanted);
  if (match) return match.value;
  if (service?.booking === "quote") return wanted === "emergency" || wanted === "today" ? "asap" : "week";
  return "today";
}

// True when the text only names the service ("plumber", "maid"), so it says
// nothing worth copying into the details.
function namesService(text: string, service: Service) {
  const t = normalize(text);
  return [service.name, service.pro, ...service.keywords].some((w) => normalize(w) === t);
}

function bestMatchNote(q: string, service: Service) {
  return `Best match for “${q}”: ${service.name}. Not right? Pick another service below.`;
}

function catchAllNote(q: string) {
  return `“${q}” isn't one of our listed services, so you can choose from pros who take on odd jobs. Prefer a specific service? Pick one below.`;
}

// The chosen business's own listings for a service, to book one of them.
function listingsFor(catalog: Catalog, service: Service, business: Business) {
  return catalog.listings.filter((l) => l.service === service.slug && l.businessId === business.id);
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// "2026-10-23" -> "Friday 23 October", so the date reads the same whatever
// order the browser's date box uses.
function dayInWords(isoDate: string) {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return "";
  const date = new Date(y, m - 1, d);
  return `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

// A signed-in customer's saved details fill in the form, but never over
// what the link asked for. They stay editable (a request for a parent, say).
function initialState(params: URLSearchParams, catalog: Catalog, customer: CustomerPrefill | null) {
  const q = params.get("q")?.trim() ?? "";
  const listed = getListing(catalog, params.get("listing"));
  const pro = (listed && businessOf(catalog, listed)) ?? getBusiness(catalog, params.get("pro"));
  // "trade" is the older name for "service", still in old links.
  const fromUrl =
    getService(catalog, params.get("service") ?? params.get("trade")) ??
    getService(catalog, listed?.service) ??
    getService(catalog, pro?.service);
  const matched = !fromUrl && q ? matchServices(catalog, q)[0]?.service : undefined;
  const guessed = !fromUrl && q ? (matched ?? getService(catalog, CATCH_ALL)) : undefined;
  const service = fromUrl ?? guessed;
  const fixed = listed && listed.service === service?.slug ? listed : undefined;
  const hourOptions = visitHourOptions(service);

  let note: string | null = null;
  if (guessed) note = matched ? bestMatchNote(q, guessed) : catchAllNote(q);

  const draft: Draft = {
    service: service?.slug ?? "",
    problem: "",
    listingId: fixed?.id,
    description: q && !(service && namesService(q, service)) ? q : "",
    photos: [],
    urgency: fitUrgency(service, params.get("urgency")),
    timeWindow: timeWindows[1],
    frequency: "once",
    date: "",
    hours: (fixed && hoursFromDuration(fixed.duration)) || hourOptions[0],
    location: readLocation(params) ?? (customer?.location.label ? customer.location : { label: "" }),
    address: customer?.address ?? "",
    accessNotes: "",
    name: customer?.name ?? "",
    phone: customer?.phone ?? "",
    email: "",
    preferredPro: pro && service && offers(pro, service.slug) ? pro.slug : undefined,
  };
  const search: ServiceSearchValue = service && q ? { q, service: service.slug } : { q };
  return { draft, note, search, step: fromUrl ? 1 : 0 };
}

const noSubscribe = () => () => {};

// The request form. `customer` is a signed-in customer's saved details
// (null for everyone else, who sends the request as a guest).
export function RequestWizard({ customer = null }: { customer?: CustomerPrefill | null }) {
  const params = useSearchParams();
  const catalog = useCatalog();
  const cardRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const submitErrorRef = useRef<HTMLDivElement>(null);
  const stepChanged = useRef(false);
  const [init] = useState(() => initialState(params, catalog, customer));
  const [step, setStep] = useState(init.step);
  const [draft, setDraft] = useState(init.draft);
  const [search, setSearch] = useState(init.search);
  const [searchNote, setSearchNote] = useState(init.note);
  const [problems, setProblems] = useState<Problems>({});
  // Changing one answer from the Check step comes straight back to it.
  const [editing, setEditing] = useState(false);
  const [submitting, startSubmit] = useTransition();
  const [submitError, setSubmitError] = useState<string | null>(null);
  // Today's date for the date picker, read in the browser only, and the
  // last day a visit can be booked for (a year ahead).
  const today = useSyncExternalStore(noSubscribe, () => isoDay(new Date()), () => "");
  const lastDay = useSyncExternalStore(noSubscribe, () => isoDay(new Date(Date.now() + 365 * 86_400_000)), () => "");

  // A new step says so: its heading takes focus and the form scrolls back
  // to its top. Not on the first render.
  useEffect(() => {
    if (!stepChanged.current) return;
    stepChanged.current = false;
    headingRef.current?.focus({ preventScroll: true });
    const top = cardRef.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) cardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [step]);

  // Editing an answer clears what was said about it.
  const update = (patch: Partial<Draft>, fixes?: keyof Problems) => {
    setDraft((d) => ({ ...d, ...patch }));
    if (fixes && problems[fixes]) setProblems((p) => ({ ...p, [fixes]: undefined }));
  };
  const service = getService(catalog, draft.service);
  const booking = service?.booking ?? "callout";
  // The listing being booked, if any. "fixed" when it has a set price.
  const listing = getListing(catalog, draft.listingId);
  const fixed = listing && listing.priceType !== "quote" ? listing : undefined;
  const emergency = draft.urgency === "emergency" && booking === "callout" && (!service || service.emergency);
  const preferredPro = getBusiness(catalog, draft.preferredPro);
  const plural = proNoun(service, true);
  // The price the Check step shows: the listing booked, or the chosen
  // business's first price for this service.
  const chosenPrice = listing ?? (preferredPro && service ? pricesFor(catalog, preferredPro, service.slug)[0] : undefined);

  const label = draft.location.label.trim();
  const { lat, lng } = draft.location;
  const point = lat !== undefined && lng !== undefined ? { lat, lng } : undefined;
  const hasCoords = Boolean(point);
  const typedPlace = point ? undefined : resolvePlace(label);
  // The suburb pros are matched on: the one typed, or the nearest to a
  // picked address or the person's current location.
  const placeName = point ? placeAt(label, point).name : typedPlace?.name;
  // Where businesses' distances are measured from.
  const where = point ?? (typedPlace ? { lat: typedPlace.lat, lng: typedPlace.lng } : undefined);

  // What stops a step from going on, in words to show under the field.
  function check(at: number): Problems {
    const found: Problems = {};
    if (at === 0 && !service && !search.q.trim()) {
      found.service = "Type what you need, or choose a service from the list below.";
    }
    if (at === 1 && !listing && !draft.problem && draft.description.trim().length < 3) {
      found.details = draft.description.trim()
        ? "Tell us a little more, in a few words."
        : booking === "callout"
          ? "Pick the closest problem above, or tell us in a few words what's wrong."
          : "Pick one of the options above, or tell us in a few words what you need.";
    }
    if (at === 2 && booking === "visit") {
      if (!draft.date) found.date = "Choose the day you'd like them to come.";
      else if (today && draft.date < today) found.date = "Pick a date from today onwards.";
      else if (lastDay && draft.date > lastDay) found.date = "Pick a date within the next year.";
    }
    if (at === 3) {
      if (!label) found.where = "Add your suburb, for example Rondebosch.";
      if (!draft.address.trim()) found.address = "Add your street address. Only the business you choose sees it.";
      if (!draft.name.trim()) found.name = "Add your name.";
      const digits = draft.phone.replace(/\D/g, "").length;
      if (!digits) found.phone = "Add your mobile number, like 082 123 4567, so the business can call you.";
      else if (digits < 9) found.phone = "Add the whole number, like 082 123 4567.";
      const email = draft.email.trim();
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) found.email = "Check your email address, or leave it empty.";
    }
    if (at === CHOOSE && !(preferredPro && service && offers(preferredPro, service.slug))) {
      found.business = `Choose the ${service ? proNoun(service) : "business"} to send your request to.`;
    }
    return found;
  }

  // Shows what's missing and moves to the first box that needs it. False
  // when there's nothing to fix.
  function report(found: Problems) {
    setProblems(found);
    const first = (Object.keys(fieldIds) as (keyof Problems)[]).find((k) => found[k]);
    if (!first) return false;
    const box = document.getElementById(fieldIds[first]);
    box?.scrollIntoView({ block: "center" });
    // Quietly: the suburb and search boxes' suggestions would cover the
    // message under them.
    focusQuietly(box, { preventScroll: true });
    return true;
  }

  function chooseService(s: Service, pick: { listingId?: string; problem?: string; preferredPro?: string } = {}) {
    setProblems({});
    setDraft((d) => {
      const same = d.service === s.slug;
      const keepListing = pick.problem === undefined && same ? d.listingId : undefined;
      const picked = getListing(catalog, pick.listingId ?? keepListing);
      const chosen = picked?.service === s.slug ? picked : undefined;
      const hourOptions = visitHourOptions(s);
      // A listing belongs to one business, so booking it asks them.
      const pro = (chosen && businessOf(catalog, chosen)) ?? getBusiness(catalog, pick.preferredPro ?? d.preferredPro);
      return {
        ...d,
        service: s.slug,
        listingId: chosen?.id,
        problem: chosen ? "" : (pick.problem ?? (same ? d.problem : "")),
        urgency: fitUrgency(s, d.urgency),
        hours: chosen
          ? (hoursFromDuration(chosen.duration) ?? hourOptions[0])
          : same && hourOptions.includes(d.hours)
            ? d.hours
            : hourOptions[0],
        preferredPro: pro && offers(pro, s.slug) ? pro.slug : undefined,
      };
    });
  }

  // A business (and maybe one of its prices) from the Choose step.
  function chooseBusiness(choice: ChosenBusiness) {
    if (!service) return;
    setProblems((p) => ({ ...p, business: undefined }));
    const picked = getListing(catalog, choice.listingId);
    const own = picked && businessOf(catalog, picked)?.slug === choice.slug ? picked : undefined;
    // Keep a listing booked earlier when it is this business's own.
    const kept = !own && listing && businessOf(catalog, listing)?.slug === choice.slug ? listing : undefined;
    const booked = own ?? kept;
    setDraft((d) => ({
      ...d,
      preferredPro: choice.slug,
      listingId: booked?.id,
      problem: booked ? "" : d.problem,
      hours: (booked && hoursFromDuration(booked.duration)) || d.hours,
    }));
  }

  function changeSearch(value: ServiceSearchValue) {
    setSearch(value);
    setSearchNote(null);
    if (problems.service) setProblems({});
    const s = getService(catalog, value.service);
    if (!s) return;
    const problem = s.problems.includes(value.q) ? value.q : undefined;
    chooseService(s, { listingId: value.listing, problem, preferredPro: value.pro });
  }

  // Free text: pick the closest service, or odd jobs when nothing fits, and
  // keep their words for the details.
  function matchTyped(value: ServiceSearchValue) {
    const q = value.q.trim();
    if (!q) return undefined;
    const matched = matchServices(catalog, q)[0]?.service;
    const best = matched ?? getService(catalog, CATCH_ALL);
    if (!best) return undefined;
    chooseService(best);
    if (!draft.description.trim() && !namesService(q, best)) update({ description: q });
    setSearch({ q: value.q, service: best.slug });
    setSearchNote(matched ? bestMatchNote(q, best) : catchAllNote(q));
    return best;
  }

  function submitSearch(value: ServiceSearchValue) {
    if (value.service && getService(catalog, value.service)) goTo(1);
    else matchTyped(value);
  }

  function pickTile(s: Service) {
    setSearchNote(null);
    setSearch({ q: s.name, service: s.slug });
    chooseService(s);
  }

  function goTo(next: number) {
    stepChanged.current = true;
    setProblems({});
    setSubmitError(null);
    if (next === CHECK) setEditing(false);
    setStep(next);
  }

  // From the Check step: change one answer, then come straight back. A new
  // service changes the questions after it, so that one goes step by step.
  function edit(at: number) {
    setEditing(at > 0);
    goTo(at);
  }

  function next() {
    // Text typed but not picked from the list (even after picking a service
    // earlier) decides the service.
    if (step === 0 && search.q.trim() && !search.service) {
      if (matchTyped(search)) goTo(1);
      return;
    }
    if (report(check(step))) return;
    if (step === 1 && booking === "visit" && (!draft.date || draft.date < isoDay(new Date()))) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      update({ date: isoDay(tomorrow) });
    }
    if (step === 3 && !hasCoords && typedPlace) update({ location: locationFromText(label) ?? draft.location });
    if (editing) {
      const stuck = [1, 2, 3, CHOOSE].find((s) => s !== step && Object.keys(check(s)).length);
      goTo(stuck ?? CHECK);
    } else {
      goTo(step + 1);
    }
  }

  async function addPhotos(files: File[]) {
    const room = MAX_PHOTOS - draft.photos.length;
    const results = await Promise.allSettled(files.slice(0, room).map(toPhoto));
    const thumbs = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    setPhotoError(
      thumbs.length < results.length
        ? "We couldn't read that photo. Try a JPG or PNG."
        : files.length > room
          ? `You can add up to ${MAX_PHOTOS} photos, so we added the first ${room}.`
          : null,
    );
    setDraft((d) => ({ ...d, photos: [...d.photos, ...thumbs].slice(0, MAX_PHOTOS) }));
  }
  const [photoError, setPhotoError] = useState<string | null>(null);

  // A street address picked from the suggestions fills in the street too.
  function changeLocation(location: LocationValue) {
    const picked = location.lat !== undefined && location.label.includes(",") && !getPlace(location.label);
    const street = location.label.split(",")[0].trim();
    update(picked && !draft.address.trim() ? { location, address: street } : { location }, "where");
    if (picked && problems.address) setProblems((p) => ({ ...p, address: undefined }));
  }

  function buildRequest(): RequestInput {
    const location = hasCoords ? draft.location : (locationFromText(label) ?? draft.location);
    return {
      service: draft.service,
      listing: listing?.id,
      pro: draft.preferredPro,
      problem: draft.problem,
      description: draft.description.trim(),
      photos: draft.photos,
      ...(booking === "visit"
        ? { visit: { frequency: draft.frequency, date: draft.date, hours: draft.hours } }
        : { urgency: draft.urgency, timeWindow: emergency ? "" : draft.timeWindow }),
      location,
      address: draft.address.trim(),
      accessNotes: draft.accessNotes.trim(),
      name: draft.name.trim(),
      phone: draft.phone.trim(),
      email: customer ? undefined : draft.email.trim(),
    };
  }

  // The "When" line for the summary, worded the way the request page shows it.
  function whenPreview() {
    const request = buildRequest();
    return whenText(
      {
        visit: request.visit ? { ...request.visit, frequency: request.visit.frequency as VisitFrequency } : null,
        urgency: (request.urgency as Urgency | undefined) ?? null,
        timeWindow: request.timeWindow ?? "",
        listing: listing ? { ...listing, id: listing.id } : null,
      },
      booking,
    );
  }

  function submit() {
    if (!service) return goTo(0);
    // Answers can go stale (a date that is now in the past), so check them
    // all once more before sending.
    const stuck = [1, 2, 3, CHOOSE].find((s) => Object.keys(check(s)).length);
    if (stuck !== undefined) {
      setEditing(true);
      goTo(stuck);
      return;
    }
    setSubmitError(null);
    startSubmit(async () => {
      // On success this navigates to the new request's page.
      const result = await submitRequest(buildRequest());
      if (result?.error) {
        setSubmitError(result.error);
        requestAnimationFrame(() => submitErrorRef.current?.focus());
      }
    });
  }

  const serviceTag = service && (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <ServiceIconDisc icon={service.icon} className="size-10 rounded-xl" />
      <span className="font-bold">{service.name}</span>
      <Button variant="tertiary" onClick={() => edit(0)} className="-ml-1">
        Change <span className="sr-only">service</span>
      </Button>
    </div>
  );

  const listingChoices = service && !listing && preferredPro && (
    <ListingChoices
      list={listingsFor(catalog, service, preferredPro)}
      business={preferredPro.name}
      title={booking === "visit" ? `Book one of ${preferredPro.name}'s services` : `Or book ${preferredPro.name} at a set price`}
      onPick={(l) => chooseService(service, { listingId: l.id })}
    />
  );

  return (
    <div
      ref={cardRef}
      className="scroll-mt-24 sm:rounded-panel sm:border sm:border-line sm:bg-white sm:p-8 sm:shadow-panel"
    >
      {emergency && (
        <Notice tone="alarm" icon={<Siren />} title="Emergency request" className="mb-6">
          The business you choose sees it marked as urgent. Emergency rates apply.
        </Notice>
      )}

      <Progress step={step} />

      {step === 0 && (
        <Step headingRef={headingRef} title={emergency ? "What's the emergency?" : "What do you need help with?"}>
          {!customer && <TrustLine />}
          <div>
            <ServiceSearch
              id={fieldIds.service}
              label="Type what you need"
              showLabel
              value={search}
              onChange={changeSearch}
              onSubmit={submitSearch}
              submitOnPick
              invalid={Boolean(problems.service)}
              describedBy={problems.service ? `${fieldIds.service}-error` : undefined}
            />
            <FieldError id={`${fieldIds.service}-error`} message={problems.service} />
            {searchNote && <p className="mt-2 text-body-sm text-ink-soft [overflow-wrap:anywhere]">{searchNote}</p>}
          </div>

          {service && (
            <div className="flex flex-col gap-3 rounded-input bg-brand-100 p-4 sm:flex-row sm:items-center">
              <p className="flex min-w-0 flex-1 items-start gap-2.5">
                <Check className="mt-1 size-5 shrink-0 text-brand-700" strokeWidth={2.75} aria-hidden />
                <span className="min-w-0">
                  Selected: <span className="font-bold">{service.name}</span>
                  {preferredPro && <span className="text-ink-soft"> with {preferredPro.name}</span>}
                </span>
              </p>
              {/* The main Continue is below the list of services, out of
                  sight on most screens. */}
              <Button onClick={next} icon={<ArrowRight />} className="w-full sm:w-auto">
                Continue to {steps[1]}
              </Button>
            </div>
          )}

          <section aria-labelledby="request-services" className="space-y-6">
            <h2 id="request-services" className="heading-3">
              Or choose a service
            </h2>
            {emergency && (
              <ServiceGroupTiles
                title="Emergency call-outs"
                list={catalog.services.filter((s) => s.emergency)}
                selected={draft.service}
                onPick={pickTile}
              />
            )}
            {groups.map((g) => (
              <ServiceGroupTiles
                key={g.slug}
                title={g.name}
                list={servicesInGroup(catalog, g.slug)}
                selected={draft.service}
                onPick={pickTile}
              />
            ))}
          </section>
        </Step>
      )}

      {step === 1 && service && (
        <Step
          headingRef={headingRef}
          eyebrow={serviceTag}
          title={
            listing
              ? "Your booking"
              : booking === "visit"
                ? "What do you need done?"
                : booking === "quote"
                  ? "What's the job?"
                  : "What's the problem?"
          }
        >
          {listing ? (
            <div className="rounded-card bg-brand-100 p-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                <div className="min-w-0">
                  <p className="heading-3">{listing.name}</p>
                  {preferredPro && <p className="mt-1 font-semibold">{preferredPro.name}</p>}
                  {listing.description && <p className="mt-1 text-body-sm text-ink-soft">{listing.description}</p>}
                  {listing.duration && <p className="mt-1 text-body-sm text-ink-soft">{listing.duration}</p>}
                </div>
                <p className="price shrink-0 text-2xl font-extrabold">{listingPrice(listing)}</p>
              </div>
              <Button variant="tertiary" onClick={() => chooseService(service, { problem: "" })} className="-ml-3 mt-2">
                Not quite right? Describe what you need instead
              </Button>
            </div>
          ) : (
            <>
              <div role="group" aria-labelledby="request-problems">
                <p id="request-problems" className="label">
                  {booking === "callout" ? "Common problems" : "Common jobs"}
                </p>
                <p className="hint">Pick the closest, or describe it below.</p>
                <div className="flex flex-wrap gap-2">
                  {service.problems.map((p) => (
                    <Chip
                      key={p}
                      selected={draft.problem === p}
                      onClick={() => update({ problem: draft.problem === p ? "" : p }, "details")}
                    >
                      {p}
                    </Chip>
                  ))}
                </div>
              </div>
              {booking === "visit" && listingChoices}
            </>
          )}

          <Field
            label={`Tell the ${proNoun(service)} more`}
            hint={detailHints[service.slug] ?? bookingHints[booking]}
            optional={Boolean(listing || draft.problem)}
            error={problems.details}
          >
            <textarea
              id={fieldIds.details}
              rows={4}
              value={draft.description}
              onChange={(e) => update({ description: e.target.value }, "details")}
              placeholder={detailExamples[booking]}
              className="input"
            />
          </Field>

          <Photos
            photos={draft.photos}
            hint={photoHints[booking]}
            error={photoError}
            onAdd={addPhotos}
            onRemove={(i) => {
              setPhotoError(null);
              update({ photos: draft.photos.filter((_, j) => j !== i) });
            }}
          />

          {booking !== "visit" && listingChoices}
        </Step>
      )}

      {step === 2 && service && booking === "callout" && (
        <Step headingRef={headingRef} eyebrow={serviceTag} title="How soon do you need someone?">
          <ChoiceCards
            name="urgency"
            label="How soon"
            options={urgencyChoices(service)}
            value={draft.urgency}
            onChange={(urgency) => update({ urgency })}
          />
          {!emergency && (
            <TimeWindows label="Preferred time" value={draft.timeWindow} onChange={(timeWindow) => update({ timeWindow })} />
          )}
        </Step>
      )}

      {step === 2 && service && booking === "visit" && (
        <Step headingRef={headingRef} eyebrow={serviceTag} title="When should they come?">
          <ChoiceCards
            name="frequency"
            label="How often?"
            showLabel
            columns="grid-cols-2 sm:grid-cols-4"
            options={frequencyOptions.map((f) => ({ value: f.value, label: f.label }))}
            value={draft.frequency}
            onChange={(frequency) => update({ frequency })}
          />
          <Field
            label={draft.frequency === "once" ? "Date" : "First visit"}
            hint="Pick a day from today onwards."
            error={problems.date}
          >
            <input
              id={fieldIds.date}
              type="date"
              min={today || undefined}
              max={lastDay || undefined}
              value={draft.date}
              onChange={(e) => update({ date: e.target.value }, "date")}
              className="input sm:max-w-xs"
            />
          </Field>
          {draft.date && !problems.date && dayInWords(draft.date) && (
            <p className="-mt-3 flex items-center gap-2 text-body-sm font-semibold text-ink-soft">
              <Check className="size-5 shrink-0 text-leaf" strokeWidth={2.75} aria-hidden />
              That&apos;s {dayInWords(draft.date)}.
            </p>
          )}
          {listing?.duration ? (
            <div>
              <p className="label">How long?</p>
              <p className="text-ink-soft">{listing.duration}, as listed.</p>
            </div>
          ) : (
            <div role="radiogroup" aria-labelledby="request-hours">
              <p id="request-hours" className="label">
                How long?
              </p>
              <div className="flex flex-wrap gap-2">
                {visitHourOptions(service).map((h) => (
                  <Chip key={h} role="radio" selected={draft.hours === h} onClick={() => update({ hours: h })}>
                    {hoursText(h)}
                  </Chip>
                ))}
              </div>
            </div>
          )}
          <VisitPriceHint service={service} hours={draft.hours} frequency={draft.frequency} listing={listing} />
        </Step>
      )}

      {step === 2 && service && booking === "quote" && (
        <Step headingRef={headingRef} eyebrow={serviceTag} title="When do you want it done?">
          <ChoiceCards
            name="timeframe"
            label="When"
            options={timeframeOptions}
            value={draft.urgency}
            onChange={(urgency) => update({ urgency })}
          />
          <TimeWindows
            label={fixed ? "Best time to start" : "Best time for a site visit"}
            value={draft.timeWindow}
            onChange={(timeWindow) => update({ timeWindow })}
          />
          <Notice tone="sand">
            {fixed
              ? `This has a listed price, so no site visit should be needed. ${preferredPro?.name ?? `Your ${proNoun(service)}`} confirms the start time.`
              : `The ${proNoun(service)} you choose may visit to measure up first. They agree the price with you before any work starts.`}
          </Notice>
        </Step>
      )}

      {step === 3 && (
        <Step headingRef={headingRef} eyebrow={serviceTag} title={booking === "visit" ? "Where do they need to come?" : "Where should the pro come?"}>
          {customer && (
            <Notice tone="peach" data-testid="request-prefilled">
              Filled in from your account. Change anything for this request.
            </Notice>
          )}
          <div>
            <LocationInput
              id={fieldIds.where}
              label="Your suburb"
              showLabel
              hint={`We use it to find ${plural} near you.`}
              value={draft.location}
              onChange={changeLocation}
              invalid={Boolean(problems.where)}
              describedBy={problems.where ? `${fieldIds.where}-error` : undefined}
            />
            <FieldError id={`${fieldIds.where}-error`} message={problems.where} />
            {label && !placeName ? (
              <p className="mt-2 flex items-start gap-2 text-body-sm text-ink-soft [overflow-wrap:anywhere]">
                <Info className="mt-0.5 size-5 shrink-0" aria-hidden />
                <span>
                  We can&apos;t place “{label}” on the map yet. Add your suburb so we can find {plural} near you, or carry
                  on and we&apos;ll show you {plural} across {site.city}.
                </span>
              </p>
            ) : placeName ? (
              <p className="mt-2 flex items-start gap-2 text-body-sm text-ink-soft">
                <MapPin className="mt-0.5 size-5 shrink-0" aria-hidden /> We&apos;ll look for {plural} near {placeName}.
              </p>
            ) : null}
          </div>
          <Field label="Street address" hint="Only shared with the business you choose." error={problems.address}>
            <input
              id={fieldIds.address}
              value={draft.address}
              onChange={(e) => update({ address: e.target.value }, "address")}
              placeholder="For example: 12 Main Road"
              className="input"
              autoComplete="street-address"
            />
          </Field>
          <Field label="Access notes" hint="Gate code, parking, pets or which unit." optional>
            <input
              value={draft.accessNotes}
              onChange={(e) => update({ accessNotes: e.target.value })}
              placeholder="For example: ring at gate 2"
              className="input"
            />
          </Field>

          <h2 className="heading-3 pt-2">How they reach you</h2>
          <Field label="Your name" error={problems.name}>
            <input
              id={fieldIds.name}
              value={draft.name}
              onChange={(e) => update({ name: e.target.value }, "name")}
              className="input"
              autoComplete="name"
            />
          </Field>
          <Field label="Mobile number" hint="Only the business you choose gets it, so they can call or WhatsApp you." error={problems.phone}>
            <input
              id={fieldIds.phone}
              value={draft.phone}
              onChange={(e) => update({ phone: e.target.value }, "phone")}
              type="tel"
              inputMode="tel"
              className="input"
              autoComplete="tel"
              placeholder="For example: 082 123 4567"
            />
          </Field>
          {!customer && (
            <Field label="Email" hint="We email you when they reply. Leave it empty to check by text message instead." optional error={problems.email}>
              <input
                id={fieldIds.email}
                value={draft.email}
                onChange={(e) => update({ email: e.target.value }, "email")}
                type="email"
                inputMode="email"
                className="input"
                autoComplete="email"
                placeholder="For example: thandi@gmail.com"
              />
            </Field>
          )}
        </Step>
      )}

      {step === CHOOSE && service && (
        <Step headingRef={headingRef} eyebrow={serviceTag} title={`Choose your ${proNoun(service)}`}>
          <p className="-mt-2 text-ink-soft">
            Compare their prices, reviews and photos. Your request goes only to the one you choose, and you talk to them
            directly.
          </p>
          <div id={fieldIds.business} tabIndex={-1} className="outline-none">
            <FieldError id={`${fieldIds.business}-error`} message={problems.business} />
          </div>
          <BusinessChoice
            service={service}
            point={where}
            chosen={preferredPro ? { slug: preferredPro.slug, listingId: listing?.id } : undefined}
            onChoose={chooseBusiness}
          />
        </Step>
      )}

      {step === CHECK && service && (
        <Step headingRef={headingRef} eyebrow={serviceTag} title="Check your request">
          <dl className="divide-y divide-line rounded-card border border-line bg-white">
            <Row label="Service" onChange={() => edit(0)}>
              {service.name}
            </Row>
            <Row label={booking === "callout" ? "Problem" : booking === "quote" ? "Job" : "What"} onChange={() => edit(1)}>
              {listing ? (
                <>
                  {listing.name} (<span className="price">{listingPrice(listing)}</span>)
                </>
              ) : (
                draft.problem || "Described below"
              )}
            </Row>
            {draft.description.trim() && (
              <Row label="Details" onChange={() => edit(1)}>
                <span className="whitespace-pre-line">{draft.description.trim()}</span>
              </Row>
            )}
            <Row label="Photos" onChange={() => edit(1)}>
              {draft.photos.length ? `${draft.photos.length} added` : "None"}
            </Row>
            <Row label="When" onChange={() => edit(2)}>
              {whenPreview()}
            </Row>
            <Row label="Where" onChange={() => edit(3)}>
              {draft.address}, {buildRequest().location.label}
            </Row>
            {draft.accessNotes.trim() && (
              <Row label="Access" onChange={() => edit(3)}>
                {draft.accessNotes.trim()}
              </Row>
            )}
            <Row label="Contact" onChange={() => edit(3)}>
              {draft.name}, <span className="whitespace-nowrap">{draft.phone}</span>
              {!customer && draft.email.trim() && <span className="block font-medium">{draft.email.trim()}</span>}
            </Row>
            {preferredPro && (
              <Row label="Sent to" onChange={() => edit(CHOOSE)}>
                {preferredPro.name}
                <span className="block font-medium text-ink-soft">
                  {chosenPrice ? listingPrice(chosenPrice) : "Price agreed with you"}
                </span>
              </Row>
            )}
          </dl>
          <div className="space-y-2 text-ink-soft">
            <p>
              Only {preferredPro?.name ?? `the ${proNoun(service)} you chose`} sees this. They accept it with a day and
              time, or let you know they can&apos;t, and then you choose someone else. Call, WhatsApp or message them
              here whenever you like.
            </p>
            <p>You pay them directly once the work is done.</p>
          </div>
          {customer && (
            <Notice tone="leaf" data-testid="request-saved-note">
              This request will be saved under My requests.
            </Notice>
          )}
          <p className="text-body-sm text-ink-soft">
            Only the business you choose gets your name, number and address. See our{" "}
            <Link href="/privacy" target="_blank" className="link">
              privacy policy
            </Link>
            .
          </p>
          {submitError && (
            <div ref={submitErrorRef} tabIndex={-1} className="outline-none">
              <FormMessage error={submitError} />
            </div>
          )}
        </Step>
      )}

      <div className="mt-8 flex flex-col gap-3 border-t border-line pt-6 sm:flex-row-reverse sm:items-center sm:justify-between">
        {step < CHECK ? (
          <Button size="lg" onClick={next} icon={<ArrowRight />} className="w-full sm:w-auto" data-testid="request-continue">
            Continue to {editing ? steps[CHECK] : steps[step + 1]}
          </Button>
        ) : (
          <Button
            size="lg"
            variant={emergency ? "danger" : "primary"}
            iconStart={emergency ? <Siren /> : undefined}
            icon={emergency ? undefined : <Send />}
            loading={submitting}
            loadingText="Sending your request..."
            onClick={submit}
            className="w-full sm:w-auto"
            data-testid="request-submit"
          >
            Send my request
          </Button>
        )}
        {step > 0 && (
          <Button
            variant="secondary"
            onClick={() => goTo(step - 1)}
            iconStart={<ArrowLeft />}
            className="w-full sm:w-auto"
            data-testid="request-back"
          >
            Back
          </Button>
        )}
      </div>
    </div>
  );
}

// An error under a box that isn't wrapped in <Field> (the search and
// location boxes lay out their own label).
function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="field-error" role="alert">
      <CircleAlert className="mt-px size-[1.375rem] shrink-0" aria-hidden />
      <span className="min-w-0 [overflow-wrap:anywhere]">{message}</span>
    </p>
  );
}

function ServiceGroupTiles({
  title,
  list,
  selected,
  onPick,
}: {
  title: string;
  list: Service[];
  selected: string;
  onPick: (s: Service) => void;
}) {
  if (!list.length) return null;
  return (
    <div>
      <h3 className="mb-2.5 text-lg font-bold">{title}</h3>
      <div className="grid grid-cols-1 gap-2 min-[30rem]:grid-cols-2">
        {list.map((s) => {
          const on = s.slug === selected;
          return (
            <button
              key={s.slug}
              type="button"
              onClick={() => onPick(s)}
              aria-pressed={on}
              className={`flex min-h-14 min-w-0 items-center gap-3 rounded-input border-2 px-3 py-2 text-left text-[1.0625rem] font-semibold leading-snug transition ${
                on ? "border-brand-600 bg-brand-100" : "border-control bg-white hover:border-ink hover:bg-brand-50"
              }`}
            >
              <span
                className={`grid size-10 shrink-0 place-items-center rounded-xl ${on ? "bg-white text-brand-700" : "bg-brand-50 text-brand-600"}`}
                aria-hidden
              >
                {on ? <Check className="size-5" strokeWidth={2.75} /> : <ServiceIcon icon={s.icon} className="size-5" />}
              </span>
              <span className="min-w-0 [overflow-wrap:anywhere]">{s.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Listings to book instead of describing the job.
function ListingChoices({
  list,
  business,
  title,
  onPick,
}: {
  list: Listing[];
  business: string;
  title: string;
  onPick: (listing: Listing) => void;
}) {
  if (!list.length) return null;
  return (
    <section aria-labelledby="request-listings">
      <h2 id="request-listings" className="label">
        {title}
      </h2>
      <p className="hint">{business}&apos;s own services, with their price.</p>
      <div className="grid grid-cols-1 gap-2">
        {list.map((l) => {
          const details = [l.duration].filter(Boolean);
          return (
            <button
              key={l.id}
              type="button"
              onClick={() => onPick(l)}
              className="flex min-h-14 items-center gap-3 rounded-input border-2 border-control bg-white px-4 py-3 text-left transition hover:border-ink hover:bg-brand-50"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-bold leading-snug">{l.name}</span>
                {details.length > 0 && (
                  <span className="block text-body-sm text-ink-soft">
                    {details.map((d, i) => (
                      <span key={i}>
                        <span className="whitespace-nowrap">
                          {d}
                          {i < details.length - 1 && " ·"}
                        </span>{" "}
                      </span>
                    ))}
                  </span>
                )}
              </span>
              <span className="price shrink-0 font-bold">{listingPrice(l)}</span>
              <ChevronRight className="size-5 shrink-0" strokeWidth={2.5} aria-hidden />
            </button>
          );
        })}
      </div>
    </section>
  );
}

// Photos to send with the request: a labelled button opens the picker, and
// each photo shows with its own Remove button.
function Photos({
  photos,
  hint,
  error,
  onAdd,
  onRemove,
}: {
  photos: string[];
  hint: string;
  error: string | null;
  onAdd: (files: File[]) => void;
  onRemove: (index: number) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const full = photos.length >= MAX_PHOTOS;
  return (
    <div role="group" aria-labelledby="request-photos" aria-describedby="request-photos-hint">
      <p id="request-photos" className="label">
        Photos <span className="font-medium text-ink-soft">(optional)</span>
      </p>
      <p id="request-photos-hint" className="hint">
        {hint} Up to {MAX_PHOTOS}.
      </p>
      {photos.length > 0 && (
        <ul className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((src, i) => (
            <li key={i} className="min-w-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Photo ${i + 1}`} className="aspect-[4/3] w-full rounded-input border border-line object-cover" />
              <Button
                variant="secondary"
                iconStart={<X />}
                onClick={() => {
                  onRemove(i);
                  addRef.current?.focus();
                }}
                aria-label={`Remove photo ${i + 1}`}
                className="mt-2 w-full"
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
      {full ? (
        <p className="text-body-sm text-ink-soft">That&apos;s the most you can add.</p>
      ) : (
        <Button ref={addRef} variant="secondary" iconStart={<Camera />} onClick={() => inputRef.current?.click()} data-testid="request-add-photos">
          {photos.length ? "Add more photos" : "Add photos"}
        </Button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        tabIndex={-1}
        aria-hidden
        className="sr-only"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length) onAdd(files);
        }}
      />
      <p className="sr-only" aria-live="polite">
        {photos.length ? `${photos.length} of ${MAX_PHOTOS} photos added.` : ""}
      </p>
      {error && (
        <p className="field-error" role="alert">
          <CircleAlert className="mt-px size-[1.375rem] shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </div>
  );
}

// What a visit costs, when the listing being booked says.
function VisitPriceHint({
  service,
  hours,
  frequency,
  listing,
}: {
  service: Service;
  hours: number;
  frequency: VisitFrequency;
  listing?: Listing;
}) {
  const perMonth = frequencyOptions.find((f) => f.value === frequency)?.perMonth ?? 0;
  const price = listing?.price ?? null;
  const perVisit =
    price === null || !listing ? null : listing.priceType === "hourly" ? price * hours : price;
  let text = `You'll see each ${proNoun(service)}'s price when you choose one.`;
  if (listing && perVisit !== null) {
    text =
      listing.priceType === "hourly"
        ? `${formatMoney(price ?? 0)} an hour, so about ${formatMoney(perVisit)} for ${hours} ${hours === 1 ? "hour" : "hours"}.`
        : listing.priceType === "from"
          ? `From ${formatMoney(perVisit)} per visit.`
          : `${formatMoney(perVisit)} per visit.`;
    if (perMonth > 0) text += ` That's roughly ${formatMoney(Math.round((perVisit * perMonth) / 10) * 10)} a month.`;
  }
  return (
    <Notice tone="sand">
      <span className="[font-variant-numeric:tabular-nums]">{text}</span> You pay your pro directly after each visit.
    </Notice>
  );
}

// Big one-of-several cards (how soon, how often), as real radio buttons so
// the arrow keys move between them. Selected: the kit's orange edge, peach
// fill and a check mark.
function ChoiceCards<T extends string>({
  name,
  label,
  showLabel = false,
  options,
  value,
  onChange,
  columns = "sm:grid-cols-2",
}: {
  name: string;
  label: string;
  showLabel?: boolean;
  options: { value: T; label: string; detail?: string }[];
  value: T;
  onChange: (value: T) => void;
  columns?: string;
}) {
  return (
    <fieldset>
      <legend className={showLabel ? "label" : "sr-only"}>{label}</legend>
      <div className={`grid gap-3 ${columns}`}>
        {options.map((o) => {
          const on = o.value === value;
          const alarm = o.value === "emergency";
          return (
            <label
              key={o.value}
              className={`relative flex min-h-14 cursor-pointer items-start gap-3 rounded-card border-2 p-4 transition has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-ink ${
                on ? "border-brand-600 bg-brand-100" : "border-control bg-white hover:border-ink hover:bg-brand-50"
              }`}
            >
              <input
                type="radio"
                name={name}
                value={o.value}
                checked={on}
                onChange={() => onChange(o.value)}
                className="sr-only"
              />
              <span className="min-w-0 flex-1">
                <span className={`flex items-center gap-2 font-bold ${alarm ? "text-alarm" : ""}`}>
                  {alarm && <Siren className="size-5 shrink-0" aria-hidden />}
                  {o.label}
                </span>
                {o.detail && <span className="mt-0.5 block text-body-sm text-ink-soft">{o.detail}</span>}
              </span>
              {on && <Check className="mt-0.5 size-6 shrink-0 text-brand-700" strokeWidth={2.75} aria-hidden />}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function TimeWindows({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div role="radiogroup" aria-labelledby="request-time">
      <p id="request-time" className="label">
        {label}
      </p>
      <div className="flex flex-wrap gap-2">
        {timeWindows.map((w) => (
          <Chip key={w} role="radio" selected={value === w} onClick={() => onChange(w)}>
            {w}
          </Chip>
        ))}
      </div>
    </div>
  );
}

// "Step 2 of 5: Details" in words on every screen size, with a bar under it.
function Progress({ step }: { step: number }) {
  return (
    <div className="mb-6">
      <p id="request-progress" className="text-body-sm font-bold text-ink-soft" data-testid="request-progress">
        Step {step + 1} of {steps.length}: <span className="text-ink">{steps[step]}</span>
      </p>
      <div className="mt-2.5 grid grid-cols-6 gap-1.5" aria-hidden>
        {steps.map((s, i) => (
          <span key={s} className={`h-2 rounded-full ${i <= step ? "bg-brand-600" : "bg-line"}`} />
        ))}
      </div>
    </div>
  );
}

function Step({
  title,
  eyebrow,
  headingRef,
  children,
}: {
  title: string;
  eyebrow?: ReactNode;
  headingRef: RefObject<HTMLHeadingElement | null>;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-6">
      <div className="space-y-2">
        {eyebrow}
        <h1 ref={headingRef} tabIndex={-1} aria-describedby="request-progress" className="heading-panel outline-none">
          {title}
        </h1>
      </div>
      {children}
    </section>
  );
}

// One line of the summary, with a Change button that goes back to the step
// that asked it.
function Row({
  label,
  onChange,
  action,
  children,
}: {
  label: string;
  onChange?: () => void;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 px-4 py-3 sm:px-5">
      <dt className="text-body-sm text-ink-soft">{label}</dt>
      <dd className="col-start-1 min-w-0 break-words font-semibold">{children}</dd>
      {(onChange || action) && (
        <dd className="col-start-2 row-span-2 row-start-1 -mr-2 self-center">
          {action ??
            (onChange && (
              <Button variant="tertiary" onClick={onChange}>
                Change <span className="sr-only">{label.toLowerCase()}</span>
              </Button>
            ))}
        </dd>
      )}
    </div>
  );
}

// The most a photo may be once encoded, matching the database's limit.
const MAX_PHOTO_CHARS = 380_000;

// Shrinks a photo to a JPEG small enough to send with the request, while
// keeping enough detail for a pro to see the problem.
function toPhoto(file: File) {
  return shrinkPhoto(file, MAX_PHOTO_CHARS);
}
