"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition, type ReactNode, type RefObject } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Camera, Check, CircleAlert, Send, Siren, X } from "lucide-react";
import type { RequestInput } from "@/lib/api/contract";
import { businessOf, getBusiness, getListing, getService, offers, pricesFor, type Business, type Catalog, type Listing, type Service } from "@/lib/data";
import {
  dayParts,
  formatDay,
  frequencyOptions,
  hoursFromDuration,
  hoursText,
  isoDay,
  nextDays,
  preferredDayText,
  timeWindows,
  urgencyForDay,
  visitHourOptions,
} from "@/lib/jobs";
import { formatMoney } from "@/lib/config";
import { getPlace, locationFromText } from "@/lib/places";
import { listingPrice } from "@/lib/prices";
import { prosHref, readDay, readLocation, readWhen } from "@/lib/urls";
import type { CustomerPrefill, LocationValue, VisitFrequency } from "@/lib/types";
import { useCatalog } from "@/components/catalog-provider";
import { Avatar } from "@/components/avatar";
import { Field, FormMessage } from "@/components/form";
import { LocationInput } from "@/components/location-input";
import { RatingLine } from "@/components/rating";
import { ServiceIcon } from "@/components/service-icon";
import { Button, Chip, Notice } from "@/components/ui";
import { shrinkPhoto } from "@/lib/shrink-photo";
import { submitRequest } from "./actions";

// Booking a business, like Fresha: the service, then the day and time,
// then a few details to confirm. The search before it (/pros) picks the
// business; without one, this page sends you there.
const steps = ["Service", "Time", "Confirm"] as const;
const [SERVICE, TIME, CONFIRM] = [0, 1, 2];

type Draft = {
  service: string;
  listingId?: string; // the business's listing being booked
  custom: boolean; // "Something else": no listing, described instead
  problem: string;
  description: string;
  photos: string[];
  emergency: boolean;
  day: string; // the day chosen, or the first visit
  timeWindow: string;
  frequency: VisitFrequency;
  hours: number;
  location: LocationValue;
  address: string;
  accessNotes: string;
  name: string;
  phone: string;
  email: string;
};

// What a step can be missing, and the id of the box to fix it in. The
// order is the order on screen, so focus goes to the first problem.
const fieldIds = {
  service: "request-service",
  day: "request-day",
  details: "request-details",
  where: "request-where",
  address: "request-address",
  name: "request-name",
  phone: "request-phone",
  email: "request-email",
} as const;
type Problems = Partial<Record<keyof typeof fieldIds, string>>;

// What the "What's wrong?" box asks for, per service where it helps.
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

// The parts of the day to choose from, from the shared list.
const slots = timeWindows.map((w) => {
  const [label, hours] = w.split(" (");
  return { value: w, label, hours: hours?.replace(")", "").replace(" to ", " – ") ?? "" };
});

// The business being booked, and what the link already chose.
function initialState(params: URLSearchParams, catalog: Catalog, customer: CustomerPrefill | null) {
  const listed = getListing(catalog, params.get("listing"));
  const pro = (listed && businessOf(catalog, listed)) ?? getBusiness(catalog, params.get("pro"));
  const asked = getService(catalog, params.get("service") ?? params.get("trade"));
  const location = readLocation(params);
  const when = readWhen(params) || (params.get("urgency") === "emergency" ? "emergency" : params.get("urgency") === "today" ? "today" : "");
  if (!pro) {
    const q = params.get("q")?.trim() || undefined;
    return { redirect: prosHref({ service: asked?.slug, q, location, when }, catalog) };
  }
  const service =
    (listed && getService(catalog, listed.service)) ??
    (asked && offers(pro, asked.slug) ? asked : undefined) ??
    getService(catalog, pro.service) ??
    getService(catalog, pro.services[0]);
  const hourOptions = visitHourOptions(service);
  const draft: Draft = {
    service: service?.slug ?? "",
    listingId: listed?.id,
    custom: false,
    problem: "",
    description: params.get("q")?.trim() ?? "",
    photos: [],
    emergency: when === "emergency" && service?.booking === "callout" && Boolean(service.emergency) && pro.emergency,
    day: readDay(params) ?? "",
    timeWindow: timeWindows[0],
    frequency: "once",
    hours: (listed && hoursFromDuration(listed.duration)) || hourOptions[0],
    location: location ?? (customer?.location.label ? customer.location : { label: "" }),
    address: customer?.address ?? "",
    accessNotes: "",
    name: customer?.name ?? "",
    phone: customer?.phone ?? "",
    email: "",
  };
  return { pro, draft, today: when === "today", step: listed ? TIME : SERVICE };
}

const noSubscribe = () => () => {};

// The booking form. `customer` is a signed-in customer's saved details
// (null for everyone else, who books as a guest).
export function RequestWizard({ customer = null }: { customer?: CustomerPrefill | null }) {
  const params = useSearchParams();
  const catalog = useCatalog();
  const router = useRouter();
  const [init] = useState(() => initialState(params, catalog, customer));

  // No business chosen yet: find one first.
  useEffect(() => {
    if ("redirect" in init && init.redirect) router.replace(init.redirect);
  }, [init, router]);
  if (!("pro" in init) || !init.pro) {
    return (
      <p className="text-ink-soft" role="status">
        Finding businesses for you...
      </p>
    );
  }
  return <Booking business={init.pro} init={init} customer={customer} />;
}

function Booking({
  business,
  init,
  customer,
}: {
  business: Business;
  init: { draft: Draft; today: boolean; step: number };
  customer: CustomerPrefill | null;
}) {
  const catalog = useCatalog();
  const cardRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const submitErrorRef = useRef<HTMLDivElement>(null);
  const stepChanged = useRef(false);
  const [step, setStep] = useState(init.step);
  const [draft, setDraft] = useState(init.draft);
  const [problems, setProblems] = useState<Problems>({});
  const [submitting, startSubmit] = useTransition();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  // Today's date, read in the browser only.
  const today = useSyncExternalStore(noSubscribe, () => isoDay(new Date()), () => "");
  const days = today ? nextDays(new Date()) : [];

  // "Today" from the search starts on today.
  const [askedToday, setAskedToday] = useState(init.today);
  if (askedToday && today) {
    setAskedToday(false);
    setDraft((d) => (d.day ? d : { ...d, day: today }));
  }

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

  const offered = business.services.map((slug) => getService(catalog, slug)).filter((s): s is Service => Boolean(s));
  const service = getService(catalog, draft.service);
  const booking = service?.booking ?? "callout";
  const listing = getListing(catalog, draft.listingId);
  const canEmergency = booking === "callout" && Boolean(service?.emergency) && business.emergency;
  const emergency = draft.emergency && canEmergency;
  const firstName = business.contactName.split(" ")[0] || business.name;
  const label = draft.location.label.trim();

  function check(at: number): Problems {
    const found: Problems = {};
    if (at === SERVICE && !listing && !draft.custom) found.service = "Choose a service, or Something else.";
    if (at === TIME && !emergency) {
      if (!draft.day) found.day = booking === "visit" ? "Choose the day you'd like them to come." : "Choose a day that suits you.";
      else if (today && draft.day < today) found.day = "Pick a day from today onwards.";
    }
    if (at === CONFIRM) {
      if (!listing && !draft.problem && draft.description.trim().length < 3) {
        found.details = draft.description.trim() ? "Tell us a little more, in a few words." : "Pick the closest, or tell us in a few words what you need.";
      }
      if (!label) found.where = "Add your suburb, for example Rondebosch.";
      if (!draft.address.trim()) found.address = `Add your street address. Only ${business.name} sees it.`;
      if (!draft.name.trim()) found.name = "Add your name.";
      const digits = draft.phone.replace(/\D/g, "").length;
      if (!digits) found.phone = `Add your mobile number, like 082 123 4567, so ${firstName} can call you.`;
      else if (digits < 9) found.phone = "Add the whole number, like 082 123 4567.";
      const email = draft.email.trim();
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) found.email = "Check your email address, or leave it empty.";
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
    box?.focus({ preventScroll: true });
    return true;
  }

  function goTo(next: number) {
    stepChanged.current = true;
    setProblems({});
    setSubmitError(null);
    setStep(next);
  }

  function next() {
    if (report(check(step))) return;
    goTo(step + 1);
  }

  // A listing, or "Something else" in a service, then on to the time.
  function chooseListing(l: Listing) {
    const s = getService(catalog, l.service);
    update({
      service: l.service,
      listingId: l.id,
      custom: false,
      problem: "",
      hours: hoursFromDuration(l.duration) ?? visitHourOptions(s)[0],
    });
    goTo(TIME);
  }
  function chooseCustom(s: Service) {
    const hourOptions = visitHourOptions(s);
    update({ service: s.slug, listingId: undefined, custom: true, hours: hourOptions.includes(draft.hours) ? draft.hours : hourOptions[0] });
    goTo(TIME);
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

  // A street address picked from the suggestions fills in the street too.
  function changeLocation(location: LocationValue) {
    const picked = location.lat !== undefined && location.label.includes(",") && !getPlace(location.label);
    const street = location.label.split(",")[0].trim();
    update(picked && !draft.address.trim() ? { location, address: street } : { location }, "where");
  }

  function buildRequest(): RequestInput {
    const hasCoords = draft.location.lat !== undefined && draft.location.lng !== undefined;
    const location = hasCoords ? draft.location : (locationFromText(label) ?? draft.location);
    const description = draft.description.trim();
    const when =
      booking === "visit"
        ? { visit: { frequency: draft.frequency, date: draft.day, hours: draft.hours } }
        : emergency
          ? { urgency: "emergency", timeWindow: "" }
          : { urgency: urgencyForDay(booking, draft.day, today || draft.day), timeWindow: draft.timeWindow };
    // Only visits keep a date, so the day chosen goes in the details.
    const dayLine = booking !== "visit" && !emergency && draft.day ? preferredDayText(draft.day, draft.timeWindow) : "";
    return {
      service: draft.service,
      listing: listing?.id,
      pro: business.slug,
      problem: draft.problem,
      description: [description, dayLine].filter(Boolean).join("\n\n"),
      photos: draft.photos,
      ...when,
      location,
      address: draft.address.trim(),
      accessNotes: draft.accessNotes.trim(),
      name: draft.name.trim(),
      phone: draft.phone.trim(),
      email: customer ? undefined : draft.email.trim(),
    };
  }

  function submit() {
    // The earlier steps can't be skipped, but check them once more.
    const stuck = [SERVICE, TIME].find((s) => Object.keys(check(s)).length);
    if (stuck !== undefined) return goTo(stuck);
    if (report(check(CONFIRM))) return;
    setSubmitError(null);
    startSubmit(async () => {
      // On success this navigates to the new booking's page.
      const result = await submitRequest(buildRequest());
      if (result?.error) {
        setSubmitError(result.error);
        requestAnimationFrame(() => submitErrorRef.current?.focus());
      }
    });
  }

  const price = listing ? listingPrice(listing) : "Price agreed with you";
  const serviceName = listing?.name ?? (service ? `${service.name}: something else` : "");
  const whenLine = emergency
    ? "As soon as possible (emergency)"
    : draft.day
      ? booking === "visit"
        ? `${formatDay(draft.day)}${draft.frequency === "once" ? "" : `, then ${frequencyOptions.find((f) => f.value === draft.frequency)?.label.toLowerCase()}`}, ${listing?.duration || hoursText(draft.hours)}`
        : `${formatDay(draft.day)}, ${draft.timeWindow.split(" (")[0].toLowerCase()}`
      : "";

  return (
    <div ref={cardRef} className="scroll-mt-24 sm:rounded-panel sm:border sm:border-line sm:bg-white sm:p-8 sm:shadow-panel">
      <Progress step={step} />

      <BusinessLine business={business} detail={step > SERVICE && serviceName ? `${serviceName} · ${price}` : undefined} />

      {step === SERVICE && (
        <Step headingRef={headingRef} title="Choose a service">
          <div id={fieldIds.service} tabIndex={-1} className="outline-none">
            <FieldError id={`${fieldIds.service}-error`} message={problems.service} />
          </div>
          {offered.map((s) => {
            const own = pricesFor(catalog, business, s.slug);
            return (
              <section key={s.slug} aria-label={s.name} className="space-y-2">
                {offered.length > 1 && (
                  <h2 className="flex items-center gap-2 text-lg font-bold">
                    <ServiceIcon icon={s.icon} className="size-5 text-brand-600" aria-hidden />
                    {s.name}
                  </h2>
                )}
                <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-white">
                  {own.map((l) => (
                    <ServiceRow
                      key={l.id}
                      title={l.name}
                      detail={l.duration}
                      price={listingPrice(l)}
                      selected={listing?.id === l.id}
                      onChoose={() => chooseListing(l)}
                    />
                  ))}
                  <ServiceRow
                    title="Something else"
                    detail={`Describe what you need, and agree the price with ${firstName}.`}
                    selected={draft.custom && draft.service === s.slug}
                    onChoose={() => chooseCustom(s)}
                    testId={`request-custom-${s.slug}`}
                  />
                </ul>
              </section>
            );
          })}
        </Step>
      )}

      {step === TIME && service && (
        <Step headingRef={headingRef} title={booking === "visit" ? "When should they come?" : "Choose a time"}>
          {canEmergency && (
            <button
              type="button"
              aria-pressed={emergency}
              onClick={() => update({ emergency: !draft.emergency }, "day")}
              className={`flex min-h-14 items-center gap-3 rounded-card border-2 p-4 text-left transition ${
                emergency ? "border-alarm bg-alarm-tint" : "border-control bg-white hover:border-ink"
              }`}
              data-testid="request-emergency"
            >
              <Siren className="size-6 shrink-0 text-alarm" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-alarm">As soon as possible</span>
                <span className="block text-body-sm text-ink-soft">An emergency call-out. Emergency rates apply.</span>
              </span>
              {emergency && <Check className="size-6 shrink-0 text-alarm" strokeWidth={2.75} aria-hidden />}
            </button>
          )}

          {!emergency && (
            <>
              {booking === "visit" && (
                <div role="radiogroup" aria-labelledby="request-often">
                  <p id="request-often" className="label">
                    How often?
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {frequencyOptions.map((f) => (
                      <Chip key={f.value} role="radio" selected={draft.frequency === f.value} onClick={() => update({ frequency: f.value })}>
                        {f.label}
                      </Chip>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="label" id="request-day-label">
                  {booking === "visit" && draft.frequency !== "once" ? "First visit" : "Which day?"}
                </p>
                <DayStrip id={fieldIds.day} days={days} value={draft.day} onChange={(day) => update({ day }, "day")} />
                <FieldError id={`${fieldIds.day}-error`} message={problems.day} />
              </div>

              {booking === "visit" ? (
                listing?.duration ? (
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
                )
              ) : (
                <div role="radiogroup" aria-labelledby="request-slot">
                  <p id="request-slot" className="label">
                    What time of day?
                  </p>
                  <div className="grid gap-2">
                    {slots.map((slot) => {
                      const on = draft.timeWindow === slot.value;
                      return (
                        <button
                          key={slot.value}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => update({ timeWindow: slot.value })}
                          className={`flex min-h-14 items-center justify-between gap-3 rounded-card border-2 px-4 py-3 text-left font-bold transition ${
                            on ? "border-brand-600 bg-brand-100" : "border-control bg-white hover:border-ink"
                          }`}
                        >
                          {slot.label}
                          <span className="flex items-center gap-2 font-medium text-ink-soft">
                            {slot.hours}
                            {on && <Check className="size-5 text-brand-700" strokeWidth={2.75} aria-hidden />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          <Notice tone="sand">
            {emergency
              ? `${business.name} sees it marked as urgent and calls you back.`
              : `${business.name} confirms the exact time with you, usually within a few hours.`}{" "}
            {booking === "visit" && listing?.price && listing.priceType === "hourly"
              ? `About ${formatMoney(listing.price * draft.hours)} a visit. `
              : ""}
            You pay them directly once the work is done.
          </Notice>
        </Step>
      )}

      {step === CONFIRM && service && (
        <Step headingRef={headingRef} title="Review and confirm">
          <dl className="divide-y divide-line rounded-card border border-line bg-white" data-testid="request-summary">
            <SummaryRow label="Service" value={serviceName} extra={price} onChange={() => goTo(SERVICE)} />
            <SummaryRow label="When" value={whenLine} onChange={() => goTo(TIME)} />
          </dl>

          <section aria-labelledby="request-what-title" className="flex flex-col gap-5">
            <h2 id="request-what-title" className="heading-3">
              {listing ? "Anything they should know?" : booking === "callout" ? "What's wrong?" : "What do you need?"}
            </h2>
            {!listing && (
              <div role="group" aria-label="Common jobs" className="flex flex-wrap gap-2">
                {service.problems.map((p) => (
                  <Chip key={p} selected={draft.problem === p} onClick={() => update({ problem: draft.problem === p ? "" : p }, "details")}>
                    {p}
                  </Chip>
                ))}
              </div>
            )}
            <Field
              label={listing || draft.problem ? "More details" : "Tell them in a few words"}
              hint={detailHints[service.slug] ?? bookingHints[booking]}
              optional={Boolean(listing || draft.problem)}
              error={problems.details}
            >
              <textarea
                id={fieldIds.details}
                rows={3}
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
          </section>

          <section aria-labelledby="request-where-title" className="flex flex-col gap-5 border-t border-line pt-6">
            <h2 id="request-where-title" className="heading-3">
              Where, and your details
            </h2>
            {customer && (
              <Notice tone="peach" data-testid="request-prefilled">
                Filled in from your account. Change anything for this booking.
              </Notice>
            )}
            <div>
              <LocationInput
                id={fieldIds.where}
                label="Your suburb"
                showLabel
                value={draft.location}
                onChange={changeLocation}
                invalid={Boolean(problems.where)}
                describedBy={problems.where ? `${fieldIds.where}-error` : undefined}
              />
              <FieldError id={`${fieldIds.where}-error`} message={problems.where} />
            </div>
            <Field label="Street address" hint={`Only ${business.name} sees it.`} error={problems.address}>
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
            <Field label="Your name" error={problems.name}>
              <input id={fieldIds.name} value={draft.name} onChange={(e) => update({ name: e.target.value }, "name")} className="input" autoComplete="name" />
            </Field>
            <Field label="Mobile number" hint={`So ${firstName} can call or WhatsApp you.`} error={problems.phone}>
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
          </section>

          <p className="text-ink-soft">
            {business.name} confirms the time, or lets you know they can&apos;t and you choose someone else. Call,
            WhatsApp or message them whenever you like, and pay them directly once the work is done.
          </p>
          {customer && (
            <Notice tone="leaf" data-testid="request-saved-note">
              This booking will be saved under My requests.
            </Notice>
          )}
          <p className="text-body-sm text-ink-soft">
            Only {business.name} gets your name, number and address. See our{" "}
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
        {step === CONFIRM ? (
          <Button
            size="lg"
            variant={emergency ? "danger" : "primary"}
            iconStart={emergency ? <Siren /> : undefined}
            icon={emergency ? undefined : <Send />}
            loading={submitting}
            loadingText="Booking..."
            onClick={submit}
            className="w-full sm:w-auto"
            data-testid="request-submit"
          >
            Confirm booking
          </Button>
        ) : step === TIME || listing || draft.custom ? (
          <Button size="lg" onClick={next} icon={<ArrowRight />} className="w-full sm:w-auto" data-testid="request-continue">
            Continue
          </Button>
        ) : null}
        {step > SERVICE ? (
          <Button variant="secondary" onClick={() => goTo(step - 1)} iconStart={<ArrowLeft />} className="w-full sm:w-auto" data-testid="request-back">
            Back
          </Button>
        ) : (
          <Link href={`/pros/${business.slug}`} className="link self-center sm:self-auto">
            Back to {business.name}
          </Link>
        )}
      </div>
    </div>
  );
}

// The business being booked, at the top of every step.
function BusinessLine({ business, detail }: { business: Business; detail?: string }) {
  return (
    <div className="mb-6 flex items-center gap-3 rounded-card border border-line bg-white p-3 sm:p-4" data-testid="request-business">
      <Avatar name={business.name} color={business.color} logo={business.logo} size="size-12 text-base" />
      <div className="min-w-0">
        <p className="font-bold leading-snug">{business.name}</p>
        {detail ? <p className="price text-body-sm text-ink-soft">{detail}</p> : <RatingLine rating={business.rating} className="text-body-sm" />}
      </div>
    </div>
  );
}

// One of the business's services, with its price and a Choose button.
function ServiceRow({
  title,
  detail,
  price,
  selected,
  onChoose,
  testId,
}: {
  title: string;
  detail?: string;
  price?: string;
  selected: boolean;
  onChoose: () => void;
  testId?: string;
}) {
  return (
    <li className={`flex items-center gap-4 p-4 ${selected ? "bg-brand-50" : ""}`}>
      <div className="min-w-0 flex-1">
        <p className="font-bold leading-snug">{title}</p>
        {detail && <p className="text-body-sm text-ink-soft">{detail}</p>}
        {price && <p className="price mt-0.5 font-extrabold">{price}</p>}
      </div>
      <Button variant={selected ? "primary" : "secondary"} onClick={onChoose} icon={selected ? <Check aria-hidden /> : undefined} className="shrink-0" data-testid={testId ?? "request-choose-service"}>
        {selected ? "Chosen" : "Choose"}
        <span className="sr-only">: {title}</span>
      </Button>
    </li>
  );
}

// Today and the next two weeks as round day buttons, scrolling sideways.
function DayStrip({ id, days, value, onChange }: { id: string; days: string[]; value: string; onChange: (day: string) => void }) {
  return (
    <div id={id} tabIndex={-1} role="radiogroup" aria-labelledby="request-day-label" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 outline-none">
      {days.map((day, i) => {
        const { weekday, day: date, month } = dayParts(day);
        const on = value === day;
        return (
          <button
            key={day}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={formatDay(day)}
            onClick={() => onChange(day)}
            className="flex w-16 shrink-0 flex-col items-center gap-1 text-body-sm font-semibold text-ink-soft"
            data-testid={`request-day-${i}`}
          >
            <span>{i === 0 ? "Today" : weekday}</span>
            <span
              className={`grid size-14 place-items-center rounded-full border-2 text-xl font-bold transition ${
                on ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white text-ink hover:border-ink"
              }`}
            >
              {date}
            </span>
            <span className="text-badge">{month}</span>
          </button>
        );
      })}
    </div>
  );
}

function SummaryRow({ label, value, extra, onChange }: { label: string; value: string; extra?: string; onChange: () => void }) {
  return (
    <div className="flex items-start gap-3 px-4 py-3 sm:px-5">
      <div className="min-w-0 flex-1">
        <dt className="text-body-sm text-ink-soft">{label}</dt>
        <dd className="font-semibold [overflow-wrap:anywhere]">
          {value}
          {extra && <span className="price block font-medium text-ink-soft">{extra}</span>}
        </dd>
      </div>
      <Button variant="tertiary" onClick={onChange} className="-mr-2 shrink-0">
        Change <span className="sr-only">{label.toLowerCase()}</span>
      </Button>
    </div>
  );
}

// "Step 2 of 3: Time" in words, with a bar under it.
function Progress({ step }: { step: number }) {
  return (
    <div className="mb-5">
      <p id="request-progress" className="text-body-sm font-bold text-ink-soft" data-testid="request-progress">
        Step {step + 1} of {steps.length}: <span className="text-ink">{steps[step]}</span>
      </p>
      <div className="mt-2.5 grid grid-cols-3 gap-1.5" aria-hidden>
        {steps.map((s, i) => (
          <span key={s} className={`h-2 rounded-full ${i <= step ? "bg-brand-600" : "bg-line"}`} />
        ))}
      </div>
    </div>
  );
}

function Step({ title, headingRef, children }: { title: string; headingRef: RefObject<HTMLHeadingElement | null>; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-6">
      <h1 ref={headingRef} tabIndex={-1} aria-describedby="request-progress" className="heading-panel outline-none">
        {title}
      </h1>
      {children}
    </section>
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

// The most a photo may be once encoded, matching the database's limit.
const MAX_PHOTO_CHARS = 380_000;

// Shrinks a photo to a JPEG small enough to send with the request, while
// keeping enough detail for a pro to see the problem.
function toPhoto(file: File) {
  return shrinkPhoto(file, MAX_PHOTO_CHARS);
}
