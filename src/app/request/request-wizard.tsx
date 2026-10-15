"use client";

import { useRef, useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Camera, Check, Info, MapPin, Siren, X } from "lucide-react";
import type { RequestInput } from "@/lib/api/contract";
import {
  businessOf,
  getBusiness,
  getListing,
  getService,
  groups,
  offers,
  proNoun,
  servicesInGroup,
  withDistance,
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
import type { LocationValue, Urgency, VisitFrequency } from "@/lib/types";
import { useCatalog } from "@/components/catalog-provider";
import { ServiceIcon } from "@/components/service-icon";
import { ServiceSearch, type ServiceSearchValue } from "@/components/service-search";
import { LocationInput } from "@/components/location-input";
import { submitRequest } from "./actions";

const steps = ["Service", "Details", "When", "Where", "Check"] as const;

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
  preferredPro?: string; // business slug
};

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

const photoHints = {
  callout: "Photos help pros quote accurately and bring the right parts.",
  visit: "Optional. Photos of the space help them plan the time.",
  quote: "Photos help pros give a closer estimate, sometimes without a site visit.",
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
  return `“${q}” isn't one of our listed services, so we'll send it to pros who take on odd jobs. Prefer a specific service? Pick one below.`;
}

// The listings to offer for a service: the chosen business's own, or a few
// from everyone.
function listingsFor(catalog: Catalog, service: Service, business?: Business) {
  const list = catalog.listings.filter((l) => l.service === service.slug && (!business || l.businessId === business.id));
  return business ? list : list.slice(0, 8);
}

function initialState(params: URLSearchParams, catalog: Catalog) {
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
    location: readLocation(params) ?? { label: "" },
    address: "",
    accessNotes: "",
    name: "",
    phone: "",
    preferredPro: pro && service && offers(pro, service.slug) ? pro.slug : undefined,
  };
  const search: ServiceSearchValue = service && q ? { q, service: service.slug } : { q };
  return { draft, note, search, step: fromUrl ? 1 : 0 };
}

const noSubscribe = () => () => {};

export function RequestWizard() {
  const params = useSearchParams();
  const catalog = useCatalog();
  const cardRef = useRef<HTMLDivElement>(null);
  const [init] = useState(() => initialState(params, catalog));
  const [step, setStep] = useState(init.step);
  const [draft, setDraft] = useState(init.draft);
  const [search, setSearch] = useState(init.search);
  const [searchNote, setSearchNote] = useState(init.note);
  const [submitting, startSubmit] = useTransition();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  // Today's date for the date picker, read in the browser only, and the
  // last day a visit can be booked for (a year ahead).
  const today = useSyncExternalStore(noSubscribe, () => isoDay(new Date()), () => "");
  const lastDay = useSyncExternalStore(noSubscribe, () => isoDay(new Date(Date.now() + 365 * 86_400_000)), () => "");

  const update = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const service = getService(catalog, draft.service);
  const booking = service?.booking ?? "callout";
  // The listing being booked, if any. "fixed" when it has a set price.
  const listing = getListing(catalog, draft.listingId);
  const fixed = listing && listing.priceType !== "quote" ? listing : undefined;
  const emergency = draft.urgency === "emergency" && booking === "callout" && (!service || service.emergency);
  const preferredPro = getBusiness(catalog, draft.preferredPro);
  const plural = proNoun(service, true);

  const label = draft.location.label.trim();
  const { lat, lng } = draft.location;
  const point = lat !== undefined && lng !== undefined ? { lat, lng } : undefined;
  const hasCoords = Boolean(point);
  const typedPlace = point ? undefined : resolvePlace(label);
  // The suburb pros are matched on: the one typed, or the nearest to a
  // picked address or the person's current location.
  const placeName = point ? placeAt(label, point).name : typedPlace?.name;
  // Listed businesses this request would go to right now.
  const where = point ?? typedPlace;
  const reach = preferredPro
    ? 1
    : service
      ? withDistance(
          catalog.businesses.filter((b) => offers(b, service.slug)),
          where,
        ).filter((r) => r.covers).length
      : 0;

  const canContinue = [
    Boolean(service || search.q.trim()),
    Boolean(listing || draft.problem || draft.description.trim().length >= 3),
    booking === "visit" ? Boolean(draft.date && draft.date >= today && draft.date <= lastDay && draft.hours) : Boolean(draft.urgency),
    Boolean(label && draft.address.trim() && draft.name.trim() && draft.phone.trim()),
    true,
  ][step];

  function chooseService(s: Service, pick: { listingId?: string; problem?: string; preferredPro?: string } = {}) {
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

  function askEveryone() {
    update({ preferredPro: undefined, listingId: undefined });
  }

  function changeSearch(value: ServiceSearchValue) {
    setSearch(value);
    setSearchNote(null);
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
    setStep(next);
    const top = cardRef.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) cardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function next() {
    // Text typed but not picked from the list (even after picking a service
    // earlier) decides the service.
    if (step === 0 && search.q.trim() && !search.service && !matchTyped(search)) return;
    if (step === 1 && booking === "visit" && (!draft.date || draft.date < isoDay(new Date()))) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      update({ date: isoDay(tomorrow) });
    }
    if (step === 3 && !hasCoords && typedPlace) update({ location: locationFromText(label) ?? draft.location });
    goTo(step + 1);
  }

  // A street address picked from the suggestions fills in the street too.
  function changeLocation(location: LocationValue) {
    const picked = location.lat !== undefined && location.label.includes(",") && !getPlace(location.label);
    const street = location.label.split(",")[0].trim();
    update(picked && !draft.address.trim() ? { location, address: street } : { location });
  }

  async function addPhotos(files: FileList | null) {
    if (!files) return;
    setPhotoError(null);
    const room = 6 - draft.photos.length;
    const results = await Promise.allSettled([...files].slice(0, room).map(toPhoto));
    const thumbs = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    if (thumbs.length < results.length) setPhotoError("We couldn't read that photo. Try a JPG or PNG.");
    setDraft((d) => ({ ...d, photos: [...d.photos, ...thumbs].slice(0, 6) }));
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
    if (!service) return;
    setSubmitError(null);
    startSubmit(async () => {
      // On success this navigates to the new request's page.
      const result = await submitRequest(buildRequest());
      if (result?.error) setSubmitError(result.error);
    });
  }

  const serviceTag = service && (
    <div className="flex items-center gap-2 text-sm">
      <span className="grid size-7 place-items-center rounded-lg bg-brand-50 text-brand-600">
        <ServiceIcon icon={service.icon} className="size-4" />
      </span>
      <span className="font-medium">{service.name}</span>
      <button type="button" onClick={() => goTo(0)} className="font-medium text-brand-700 hover:underline">
        Change
      </button>
    </div>
  );

  return (
    <div ref={cardRef} className="scroll-mt-20 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-line sm:p-8">
      {emergency && (
        <div className="-mx-5 -mt-5 mb-6 flex items-center gap-2 rounded-t-3xl bg-red-600 px-5 py-3 text-sm font-medium text-white sm:-mx-8 sm:-mt-8 sm:px-8">
          <Siren className="size-4 shrink-0" /> Emergency request: pros nearby see it marked as urgent.
        </div>
      )}

      <Progress step={step} />

      {step === 0 && (
        <Step title={emergency ? "What's the emergency?" : "What do you need?"}>
          <div>
            <ServiceSearch
              id="request-what"
              label="Search for a service"
              value={search}
              onChange={changeSearch}
              onSubmit={submitSearch}
              submitOnPick
            />
            {searchNote && <p className="mt-2 text-sm text-ink-soft [overflow-wrap:anywhere]">{searchNote}</p>}
          </div>

          {service && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-brand-50 px-4 py-3 text-sm">
              <Check className="size-4 shrink-0 text-brand-600" />
              <span className="min-w-0 flex-1">
                Selected: <span className="font-semibold">{service.name}</span>
                {preferredPro && (
                  <span className="text-ink-soft">
                    {" "}
                    with {preferredPro.name} ·{" "}
                    <button type="button" onClick={askEveryone} className="font-medium text-brand-700 hover:underline">
                      Ask all pros instead
                    </button>
                  </span>
                )}
              </span>
              {/* The main Continue is below the list of services, out of
                  sight on a laptop screen. */}
              <button
                type="button"
                onClick={next}
                className="inline-flex items-center gap-1 rounded-full bg-ink px-4 py-2 font-semibold text-white hover:bg-ink/85"
              >
                Continue <ArrowRight className="size-4" />
              </button>
            </div>
          )}

          <div>
            <p className="label">Or choose a service</p>
            <div className="-mx-1 max-h-[26rem] space-y-5 overflow-y-auto overscroll-contain px-1 pb-1 sm:max-h-none sm:overflow-visible">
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
            </div>
          </div>
        </Step>
      )}

      {step === 1 && service && (
        <Step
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
            <div className="rounded-2xl border border-brand-200 bg-brand-50 p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-semibold">{listing.name}</p>
                  {preferredPro && <p className="mt-1 text-sm">{preferredPro.name}</p>}
                  {listing.description && <p className="mt-1 text-sm text-ink-soft">{listing.description}</p>}
                  {listing.duration && <p className="mt-1 text-sm text-ink-soft">{listing.duration}</p>}
                </div>
                <p className="shrink-0 text-xl font-semibold">{listingPrice(listing)}</p>
              </div>
              <button
                type="button"
                onClick={() => chooseService(service, { problem: "" })}
                className="mt-3 text-sm font-medium text-brand-700 hover:underline"
              >
                Not quite right? Describe what you need instead
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {service.problems.map((p) => (
                  <Chip key={p} selected={draft.problem === p} onClick={() => update({ problem: draft.problem === p ? "" : p })}>
                    {p}
                  </Chip>
                ))}
              </div>
              <ListingChoices
                catalog={catalog}
                list={listingsFor(catalog, service, preferredPro)}
                showBusiness={!preferredPro}
                open={booking === "visit"}
                onPick={(l) => chooseService(service, { listingId: l.id })}
              />
            </>
          )}

          <Field label={`Tell the ${proNoun(service)} more`} hint={detailHints[service.slug] ?? bookingHints[booking]}>
            <textarea
              rows={4}
              value={draft.description}
              onChange={(e) => update({ description: e.target.value })}
              placeholder="In your own words"
              className="input"
            />
          </Field>

          <div>
            <p className="label">Photos</p>
            <p className="mb-2 text-sm text-ink-soft">{photoHints[booking]}</p>
            {photoError && (
              <p className="mb-2 text-sm text-red-600" role="alert">
                {photoError}
              </p>
            )}
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {draft.photos.map((src, i) => (
                <div key={i} className="relative aspect-square overflow-hidden rounded-xl bg-canvas">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={`Photo ${i + 1}`} className="size-full object-cover" />
                  <button
                    type="button"
                    onClick={() => update({ photos: draft.photos.filter((_, j) => j !== i) })}
                    className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-ink/70 text-white"
                    aria-label="Remove photo"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ))}
              {draft.photos.length < 6 && (
                <label className="grid aspect-square cursor-pointer place-items-center rounded-xl border-2 border-dashed border-line text-ink-soft hover:border-brand-500 hover:text-brand-600">
                  <span className="flex flex-col items-center gap-1 text-xs font-medium">
                    <Camera className="size-5" /> Add
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="sr-only"
                    onChange={(e) => addPhotos(e.target.files)}
                  />
                </label>
              )}
            </div>
          </div>
        </Step>
      )}

      {step === 2 && service && booking === "callout" && (
        <Step eyebrow={serviceTag} title="How soon do you need someone?">
          <div className="grid gap-3 sm:grid-cols-2">
            {urgencyChoices(service).map((u) => (
              <Choice key={u.value} selected={draft.urgency === u.value} onClick={() => update({ urgency: u.value })}>
                <span className={`block font-semibold ${u.value === "emergency" ? "text-red-600" : ""}`}>{u.label}</span>
                <span className="block text-sm text-ink-soft">{u.detail}</span>
              </Choice>
            ))}
          </div>
          {!emergency && (
            <Group label="Preferred time">
              <TimeWindows value={draft.timeWindow} onChange={(timeWindow) => update({ timeWindow })} />
            </Group>
          )}
        </Step>
      )}

      {step === 2 && service && booking === "visit" && (
        <Step eyebrow={serviceTag} title="When should they come?">
          <Group label="How often?">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {frequencyOptions.map((f) => (
                <Choice key={f.value} selected={draft.frequency === f.value} onClick={() => update({ frequency: f.value })}>
                  <span className="block text-sm font-semibold">{f.label}</span>
                </Choice>
              ))}
            </div>
          </Group>
          <div className="grid gap-6 sm:grid-cols-2">
            <Field label={draft.frequency === "once" ? "Date" : "First visit"}>
              <input
                type="date"
                min={today || undefined}
                max={lastDay || undefined}
                value={draft.date}
                onChange={(e) => update({ date: e.target.value })}
                className="input"
              />
            </Field>
            {listing?.duration ? (
              <Group label="How long?">
                <p className="py-3 text-sm text-ink-soft">{listing.duration}, as listed.</p>
              </Group>
            ) : (
              <Group label="How long?">
                <div className="flex flex-wrap gap-2">
                  {visitHourOptions(service).map((h) => (
                    <Chip key={h} selected={draft.hours === h} onClick={() => update({ hours: h })}>
                      {hoursText(h)}
                    </Chip>
                  ))}
                </div>
              </Group>
            )}
          </div>
          {draft.date && today && draft.date < today && (
            <p className="text-sm text-red-600">Pick a date from today onwards.</p>
          )}
          {draft.date && lastDay && draft.date > lastDay && (
            <p className="text-sm text-red-600">Pick a date within the next year.</p>
          )}
          <VisitPriceHint service={service} hours={draft.hours} frequency={draft.frequency} listing={listing} />
        </Step>
      )}

      {step === 2 && service && booking === "quote" && (
        <Step eyebrow={serviceTag} title="When do you want it done?">
          <div className="grid gap-3 sm:grid-cols-2">
            {timeframeOptions.map((u) => (
              <Choice key={u.value} selected={draft.urgency === u.value} onClick={() => update({ urgency: u.value })}>
                <span className="block font-semibold">{u.label}</span>
                <span className="block text-sm text-ink-soft">{u.detail}</span>
              </Choice>
            ))}
          </div>
          <Group label={fixed ? "Best time to start" : "Best time for a site visit"}>
            <TimeWindows value={draft.timeWindow} onChange={(timeWindow) => update({ timeWindow })} />
          </Group>
          <p className="flex gap-3 rounded-2xl bg-canvas p-4 text-sm text-ink-soft">
            <Info className="mt-0.5 size-4 shrink-0 text-brand-600" />
            {fixed
              ? `This has a listed price, so no site visit should be needed. ${preferredPro?.name ?? `Your ${proNoun(service)}`} confirms the start time.`
              : `A ${proNoun(service)} may need to visit to measure up before giving a final price. You agree a time once you pick a quote.`}
          </p>
        </Step>
      )}

      {step === 3 && (
        <Step eyebrow={serviceTag} title={booking === "visit" ? "Where do they need to come?" : "Where should the pro come?"}>
          <div>
            <p className="label">Suburb or area</p>
            <LocationInput id="request-where" label="Suburb or area" value={draft.location} onChange={changeLocation} />
            {label && !placeName ? (
              <p className="mt-1.5 text-sm text-amber-700 [overflow-wrap:anywhere]">
                We can&apos;t place “{label}” on the map yet. Add your suburb so we can find {plural} near you, or carry
                on and we&apos;ll ask {plural} across {site.city}.
              </p>
            ) : placeName ? (
              <p className="mt-1.5 flex items-start gap-1 text-sm text-ink-soft">
                <MapPin className="mt-0.5 size-3.5 shrink-0" /> We&apos;ll look for {plural} near {placeName}.
              </p>
            ) : null}
          </div>
          <Field label="Street address" hint="Only shared with the pro whose quote you accept.">
            <input
              value={draft.address}
              onChange={(e) => update({ address: e.target.value })}
              placeholder="12 Main Road"
              className="input"
              autoComplete="street-address"
            />
          </Field>
          <Field label="Access notes" hint="Gate code, parking, pets, which unit.">
            <input
              value={draft.accessNotes}
              onChange={(e) => update({ accessNotes: e.target.value })}
              placeholder="Ring the intercom at gate 2. Friendly dog."
              className="input"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Your name">
              <input value={draft.name} onChange={(e) => update({ name: e.target.value })} className="input" autoComplete="name" />
            </Field>
            <Field label="Mobile number" hint="Shared with the pro you book, so they can call you.">
              <input
                value={draft.phone}
                onChange={(e) => update({ phone: e.target.value })}
                type="tel"
                className="input"
                autoComplete="tel"
                placeholder="082 123 4567"
              />
            </Field>
          </div>
        </Step>
      )}

      {step === 4 && service && (
        <Step eyebrow={serviceTag} title="Check your request">
          <dl className="divide-y divide-line rounded-2xl border border-line">
            <Row label="Service">{service.name}</Row>
            <Row label={booking === "callout" ? "Problem" : booking === "quote" ? "Job" : "What"}>
              {listing ? `${listing.name} (${listingPrice(listing)})` : draft.problem || "Described below"}
            </Row>
            {draft.description.trim() && <Row label="Details">{draft.description.trim()}</Row>}
            <Row label="Photos">{draft.photos.length ? `${draft.photos.length} added` : "None"}</Row>
            <Row label="When">{whenPreview()}</Row>
            <Row label="Where">
              {draft.address}, {buildRequest().location.label}
            </Row>
            {draft.accessNotes.trim() && <Row label="Access">{draft.accessNotes.trim()}</Row>}
            <Row label="Contact">
              {draft.name}, {draft.phone}
            </Row>
            {preferredPro && (
              <Row label="Sent to">
                {preferredPro.name}
                {!listing && (
                  <button type="button" onClick={askEveryone} className="ml-2 font-medium text-brand-700 hover:underline">
                    Ask all pros instead
                  </button>
                )}
              </Row>
            )}
          </dl>
          <p className="text-sm text-ink-soft">
            {preferredPro
              ? `Only ${preferredPro.name} sees this. They confirm the price and time, and nothing is booked until you accept. You can ask other pros too at any time.`
              : reach === 0
                ? `No ${plural} cover your area yet. We'll keep your request open and new ${plural} who join will see it.`
                : booking === "visit"
                  ? `${reach} ${reach === 1 ? proNoun(service) : plural} near you will see this and reply with their price. Nothing is booked until you accept one.`
                  : booking === "quote"
                    ? `${reach} local ${reach === 1 ? proNoun(service) : plural} will see this and can send estimates. The final price is confirmed before any work starts.`
                    : `${reach} local ${reach === 1 ? proNoun(service) : plural} will see this and can send quotes. Nothing is booked until you accept one.`}
          </p>
          <p className="text-sm text-ink-soft">You pay the pro directly once the work is done.</p>
          <p className="text-xs text-ink-soft">
            Only the pro you book gets your name, number and address. See our{" "}
            <Link href="/privacy" target="_blank" className="font-medium text-brand-700 hover:underline">
              privacy policy
            </Link>
            .
          </p>
          {submitError && (
            <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
              {submitError}
            </p>
          )}
        </Step>
      )}

      <div className="mt-8 flex items-center justify-between gap-4">
        {step > 0 ? (
          <button
            type="button"
            onClick={() => goTo(step - 1)}
            className="inline-flex items-center gap-1 rounded-full px-4 py-2.5 text-sm font-medium text-ink-soft hover:text-ink"
          >
            <ArrowLeft className="size-4" /> Back
          </button>
        ) : (
          <span />
        )}
        {step < steps.length - 1 ? (
          <button
            type="button"
            disabled={!canContinue}
            onClick={next}
            className="inline-flex items-center gap-1 rounded-full bg-ink px-6 py-3 font-semibold text-white hover:bg-ink/85 disabled:cursor-not-allowed disabled:opacity-30"
          >
            Continue <ArrowRight className="size-4" />
          </button>
        ) : (
          <button
            type="button"
            disabled={submitting}
            onClick={submit}
            className={`inline-flex items-center gap-2 rounded-full px-6 py-3 font-semibold text-white disabled:opacity-50 ${
              emergency ? "bg-red-600 hover:bg-red-700" : "bg-brand-500 hover:bg-brand-600"
            }`}
          >
            <Check className="size-4" />
            {submitting
              ? "Sending..."
              : preferredPro
                ? `Send to ${preferredPro.contactName.split(" ")[0]}`
                : emergency
                ? "Get help now"
                : booking === "visit"
                  ? "See who's available"
                  : "Get quotes"}
          </button>
        )}
      </div>
    </div>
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
    <section>
      <h2 className="sticky top-0 z-10 bg-white py-1.5 text-xs font-semibold uppercase tracking-wide text-ink-soft sm:static">
        {title}
      </h2>
      <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {list.map((s) => {
          const on = s.slug === selected;
          return (
            <button
              key={s.slug}
              type="button"
              onClick={() => onPick(s)}
              aria-pressed={on}
              className={`flex min-w-0 items-center gap-2.5 rounded-xl p-2.5 text-left text-sm font-medium leading-tight transition ${
                on ? "bg-brand-50 ring-2 ring-brand-500" : "ring-1 ring-line hover:ring-ink/30"
              }`}
            >
              <span
                className={`grid size-8 shrink-0 place-items-center rounded-lg ${
                  on ? "bg-white text-brand-600" : "bg-canvas text-ink-soft"
                }`}
              >
                <ServiceIcon icon={s.icon} className="size-4" />
              </span>
              <span className="min-w-0">{s.name}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

// Listings to book instead of describing the job.
function ListingChoices({
  catalog,
  list,
  showBusiness,
  open,
  onPick,
}: {
  catalog: Catalog;
  list: Listing[];
  showBusiness: boolean;
  open: boolean;
  onPick: (listing: Listing) => void;
}) {
  if (!list.length) return null;
  return (
    <details className="text-sm" open={open}>
      <summary className="cursor-pointer font-medium text-brand-700">Or book a listed service</summary>
      <div className="mt-3 grid gap-2">
        {list.map((l) => {
          const details = [showBusiness ? businessOf(catalog, l)?.name : undefined, l.duration].filter(Boolean);
          return (
            <button
              key={l.id}
              type="button"
              onClick={() => onPick(l)}
              className="flex items-center justify-between gap-3 rounded-xl border border-line px-4 py-3 text-left hover:border-ink/30"
            >
              <span className="min-w-0">
                <span className="block font-medium">{l.name}</span>
                {details.length > 0 && <span className="block truncate text-xs text-ink-soft">{details.join(" · ")}</span>}
              </span>
              <span className="shrink-0 font-semibold">{listingPrice(l)}</span>
            </button>
          );
        })}
      </div>
    </details>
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
  let text = `${proNoun(service, true).replace(/^./, (c) => c.toUpperCase())} reply with their price per visit.`;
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
    <p className="flex gap-3 rounded-2xl bg-canvas p-4 text-sm text-ink-soft">
      <Info className="mt-0.5 size-4 shrink-0 text-brand-600" />
      <span>{text} You pay your pro directly after each visit.</span>
    </p>
  );
}

function TimeWindows({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {timeWindows.map((w) => (
        <Chip key={w} selected={value === w} onClick={() => onChange(w)}>
          {w}
        </Chip>
      ))}
    </div>
  );
}

function Progress({ step }: { step: number }) {
  return (
    <ol className="mb-8 flex gap-2" aria-label="Progress">
      {steps.map((s, i) => (
        <li key={s} className="flex-1">
          <span className={`block h-1.5 rounded-full ${i <= step ? "bg-brand-500" : "bg-line"}`} />
          <span className={`mt-2 hidden text-xs sm:block ${i === step ? "font-semibold text-ink" : "text-ink-soft"}`}>{s}</span>
        </li>
      ))}
    </ol>
  );
}

function Step({ title, eyebrow, children }: { title: string; eyebrow?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="space-y-6">
      <div className="space-y-2">
        {eyebrow}
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      </div>
      {children}
    </section>
  );
}

function Choice({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`rounded-2xl p-4 text-left ring-1 transition ${
        selected ? "bg-brand-50 ring-2 ring-brand-500" : "ring-line hover:ring-ink/30"
      }`}
    >
      {children}
    </button>
  );
}

function Chip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`rounded-full px-4 py-2 text-sm font-medium ring-1 transition ${
        selected ? "bg-ink text-white ring-ink" : "bg-white ring-line hover:ring-ink/30"
      }`}
    >
      {children}
    </button>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {hint && <span className="mb-2 block text-sm text-ink-soft">{hint}</span>}
      {children}
    </label>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="label">{label}</p>
      {children}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[6rem_1fr] gap-4 px-4 py-3 text-sm sm:grid-cols-[7rem_1fr]">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="min-w-0 break-words font-medium">{children}</dd>
    </div>
  );
}

// The most a photo may be once encoded, matching the database's limit.
const MAX_PHOTO_CHARS = 380_000;

// Shrinks a photo to a JPEG small enough to send with the request, while
// keeping enough detail for a pro to see the problem.
async function toPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  for (const [side, quality] of [
    [1280, 0.75],
    [1024, 0.7],
    [800, 0.65],
    [640, 0.6],
  ] as const) {
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/jpeg", quality);
    if (url.length <= MAX_PHOTO_CHARS) return url;
  }
  throw new Error("Photo too large");
}
