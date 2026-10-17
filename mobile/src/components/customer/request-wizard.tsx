// The request form, step by step, like the website's
// src/app/request/request-wizard.tsx: what they need, the details and
// photos, when, where, how to reach them, then a check before sending.
// The website asks for the address and contact details on one step; on a
// phone they get a step each.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, BackHandler, Image, Platform, Pressable, ScrollView, View } from "react-native";
import * as Crypto from "expo-crypto";
import { router, useFocusEffect } from "expo-router";
import { ArrowLeft, Camera, Check, ChevronDown, ChevronUp, Images, Info, MapPin, Siren, X } from "lucide-react-native";
import type { RequestInput } from "@shared/api/contract";
import { formatMoney, site } from "@shared/config";
import { businessOf, getBusiness, getListing, getService, groups, offers, proNoun, servicesInGroup, withDistance } from "@shared/data";
import { normalize } from "@shared/fuzzy";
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
} from "@shared/jobs";
import { getPlace, locationFromText, placeAt, resolvePlace } from "@shared/places";
import { listingPrice } from "@shared/prices";
import { matchServices } from "@shared/search";
import type { Business, Catalog, Listing, LocationValue, Service, Urgency, VisitFrequency } from "@shared/types";
import {
  Button,
  Chips,
  Choice,
  Field,
  FieldError,
  LocationField,
  Notice,
  Screen,
  ServiceIcon,
  ServiceSearchField,
  Text,
  TextField,
  Title,
  type ServiceSearchValue,
} from "@/components/ui";
import { PrivacyLink } from "@/components/privacy-link";
import { ApiError, api, errorMessage } from "@/lib/api";
import { useCatalog } from "@/lib/catalog";
import { addMyRequest } from "@/lib/my-requests";
import { jobHref, readLocation } from "@/lib/routes";
import { colors, radii } from "@/lib/theme";
import { DayPicker } from "./day-picker";
import { InfoBox } from "./parts";
import { addPhotos, MAX_PHOTOS } from "./photos";
import { loadContact, saveContact } from "./saved-contact";

const steps = ["Service", "Details", "When", "Where", "Contact", "Check"] as const;
const [SERVICE, DETAILS, WHEN, WHERE, CONTACT, CHECK] = [0, 1, 2, 3, 4, 5];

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

// The fields a message can be shown on.
type FieldName = "search" | "details" | "photos" | "when" | "location" | "address" | "name" | "phone";
type Errors = Partial<Record<FieldName, string>>;

// Which field a change to the draft fixes.
const fieldOf: Partial<Record<keyof Draft, FieldName>> = {
  problem: "details",
  listingId: "details",
  description: "details",
  photos: "photos",
  urgency: "when",
  timeWindow: "when",
  frequency: "when",
  date: "when",
  hours: "when",
  location: "location",
  address: "address",
  name: "name",
  phone: "phone",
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

// The step and field for a message the API sent back (it checks the same
// things as this form, with the same words).
const serverMessages: [RegExp, number, FieldName?][] = [
  [/^Choose a service/, SERVICE, "search"],
  [/no longer listed/, DETAILS],
  [/^Tell us a little/, DETAILS, "details"],
  [/photo/i, DETAILS, "photos"],
  [/^Choose when|^Pick a date|^Choose how soon|emergency call-outs/, WHEN, "when"],
  [/suburb or area/, WHERE, "location"],
  [/street address/, WHERE, "address"],
  [/^Add your name/, CONTACT, "name"],
  [/mobile number/, CONTACT, "phone"],
];

const serverFields: Record<string, [number, FieldName?]> = {
  service: [SERVICE, "search"],
  listing: [DETAILS],
  pro: [SERVICE],
  problem: [DETAILS, "details"],
  description: [DETAILS, "details"],
  photos: [DETAILS, "photos"],
  urgency: [WHEN, "when"],
  timeWindow: [WHEN, "when"],
  visit: [WHEN, "when"],
  location: [WHERE, "location"],
  address: [WHERE, "address"],
  accessNotes: [WHERE],
  name: [CONTACT, "name"],
  phone: [CONTACT, "phone"],
};

function errorPlace(error: unknown): { step: number; field?: FieldName } | undefined {
  if (!(error instanceof ApiError)) return undefined;
  if (error.status === 413) return { step: DETAILS, field: "photos" };
  if (error.status !== 400) return undefined;
  const key = Object.keys(error.fields).find((k) => k in serverFields);
  if (key) {
    const [step, field] = serverFields[key];
    return { step, field };
  }
  const match = serverMessages.find(([pattern]) => pattern.test(error.message));
  return match ? { step: match[1], field: match[2] } : undefined;
}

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

// The request's title, worked out the way the website does, for the list
// of requests on this phone until the request itself is loaded.
function requestTitle(request: RequestInput, listing?: Listing) {
  if (listing) return listing.name;
  if (request.problem && !/^something else/i.test(request.problem)) return request.problem;
  const first = request.description.split("\n")[0] ?? "";
  const line = (first.match(/^[^.!?]+/)?.[0] ?? first).trim();
  return line.length > 70 ? `${line.slice(0, 67).trimEnd()}...` : line;
}

function tomorrow() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return isoDay(date);
}

function initialState(params: URLSearchParams, catalog: Catalog) {
  const q = params.get("q")?.trim() ?? "";
  const listed = getListing(catalog, params.get("listing"));
  const pro = (listed && businessOf(catalog, listed)) ?? getBusiness(catalog, params.get("pro"));
  // "trade" is the older name for "service", still in old links.
  const fromUrl =
    getService(catalog, params.get("service") ?? params.get("trade")) ?? getService(catalog, listed?.service) ?? getService(catalog, pro?.service);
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
  return { draft, note, search, step: fromUrl ? DETAILS : SERVICE };
}

export function RequestWizard({ params }: { params: URLSearchParams }) {
  const catalog = useCatalog();
  const scroller = useRef<ScrollView>(null);
  const [init] = useState(() => initialState(params, catalog));
  const [step, setStep] = useState(init.step);
  const [draft, setDraft] = useState(init.draft);
  const [search, setSearch] = useState(init.search);
  const [searchNote, setSearchNote] = useState(init.note);
  const [errors, setErrors] = useState<Errors>({});
  // A message from the API about this step, shown at its top.
  const [stepError, setStepError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // The request last sent and its key: sending the same again reuses the
  // key, so one that arrived but whose answer was lost isn't made twice.
  const sent = useRef<{ body: string; key: string } | null>(null);
  const [addingPhotos, setAddingPhotos] = useState(false);
  const today = isoDay(new Date());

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
  // picked address or the phone's location.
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

  // The name and number from the last request on this phone.
  useEffect(() => {
    void loadContact().then((saved) => {
      if (saved) setDraft((d) => ({ ...d, name: d.name || saved.name, phone: d.phone || saved.phone }));
    });
  }, []);

  // Each step starts at the top.
  useEffect(() => {
    scroller.current?.scrollTo({ y: 0, animated: false });
  }, [step]);

  // Android's back button goes back a step before it leaves the form.
  const stepRef = useRef(step);
  stepRef.current = step;
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "android") return;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (stepRef.current === SERVICE) return false;
        goTo(stepRef.current - 1);
        return true;
      });
      return () => sub.remove();
    }, []),
  );

  function update(patch: Partial<Draft>) {
    setDraft((d) => ({ ...d, ...patch }));
    setStepError(null);
    const fixedFields = Object.keys(patch).map((k) => fieldOf[k as keyof Draft]);
    if (fixedFields.some(Boolean)) setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !fixedFields.includes(k as FieldName))));
  }

  function goTo(next: number) {
    setStep(next);
    setErrors({});
    setStepError(null);
    setSubmitError(null);
  }

  function chooseService(s: Service, pick: { listingId?: string; problem?: string; preferredPro?: string } = {}) {
    setErrors({});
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
        hours: chosen ? (hoursFromDuration(chosen.duration) ?? hourOptions[0]) : same && hourOptions.includes(d.hours) ? d.hours : hourOptions[0],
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
    if (!draft.description.trim() && !namesService(q, best)) setDraft((d) => ({ ...d, description: q }));
    setSearch({ q: value.q, service: best.slug });
    setSearchNote(matched ? bestMatchNote(q, best) : catchAllNote(q));
    return best;
  }

  function submitSearch(value: ServiceSearchValue) {
    if (value.service && getService(catalog, value.service)) goTo(DETAILS);
    else matchTyped(value);
  }

  function pickTile(s: Service) {
    setSearchNote(null);
    setSearch({ q: s.name, service: s.slug });
    chooseService(s);
  }

  // What's missing on a step, in the website's words.
  function problemsOn(at: number): Errors | null {
    if (at === SERVICE) return service || search.q.trim() ? null : { search: "Choose a service first." };
    if (at === DETAILS) {
      return listing || draft.problem || draft.description.trim().length >= 3 ? null : { details: "Tell us a little about what you need." };
    }
    if (at === WHEN) {
      if (booking === "visit") {
        if (!draft.date || !draft.hours) return { when: "Choose when they should come." };
        if (draft.date < today) return { when: "Pick a date from today onwards." };
        return null;
      }
      return draft.urgency ? null : { when: "Choose how soon you need it." };
    }
    if (at === WHERE) {
      const e: Errors = {};
      if (!label) e.location = "Add your suburb or area.";
      if (!draft.address.trim()) e.address = "Add your street address. Only the pro you book sees it.";
      return Object.keys(e).length ? e : null;
    }
    if (at === CONTACT) {
      const e: Errors = {};
      if (!draft.name.trim()) e.name = "Add your name.";
      if (draft.phone.replace(/\D/g, "").length < 9) e.phone = "Add a mobile number the pro can reach you on.";
      return Object.keys(e).length ? e : null;
    }
    return null;
  }

  function next() {
    const problems = problemsOn(step);
    if (problems) {
      setErrors(problems);
      return;
    }
    // Text typed but not picked from the list (even after picking a service
    // earlier) decides the service.
    if (step === SERVICE && search.q.trim() && !search.service && !matchTyped(search)) return;
    if (step === DETAILS && booking === "visit" && (!draft.date || draft.date < today)) update({ date: tomorrow() });
    if (step === WHERE && !hasCoords && typedPlace) update({ location: locationFromText(label) ?? draft.location });
    goTo(step + 1);
  }

  // A street address picked from the suggestions fills in the street too.
  function changeLocation(location: LocationValue) {
    const picked = location.lat !== undefined && location.label.includes(",") && !getPlace(location.label);
    const street = location.label.split(",")[0].trim();
    update(picked && !draft.address.trim() ? { location, address: street } : { location });
  }

  async function takePhotos(source: "camera" | "library") {
    setAddingPhotos(true);
    setErrors((e) => ({ ...e, photos: undefined }));
    const added = await addPhotos(source, MAX_PHOTOS - draft.photos.length);
    setAddingPhotos(false);
    if (added.photos.length) setDraft((d) => ({ ...d, photos: [...d.photos, ...added.photos].slice(0, MAX_PHOTOS) }));
    if (added.error) setErrors((e) => ({ ...e, photos: added.error }));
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

  async function submit() {
    if (!service || submitting) return;
    setSubmitError(null);
    setSubmitting(true);
    const request = buildRequest();
    const body = JSON.stringify(request);
    if (sent.current?.body !== body) sent.current = { body, key: Crypto.randomUUID() };
    try {
      const { id } = await api.createRequest({ ...request, key: sent.current.key });
      await Promise.all([
        addMyRequest({ id, title: requestTitle(request, listing), service: service.slug, createdAt: new Date().toISOString() }),
        saveContact({ name: request.name, phone: request.phone }),
      ]);
      router.replace(`${jobHref(id)}?new=1`);
    } catch (e) {
      setSubmitting(false);
      const message = errorMessage(e);
      const place = errorPlace(e);
      if (place && place.step < CHECK) {
        // Back to the step it's about, with the message there.
        goTo(place.step);
        setStepError(message);
        if (place.field) setErrors({ [place.field]: message });
      } else {
        setSubmitError(message);
      }
    }
  }

  const serviceTag = service ? (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <View style={{ width: 28, height: 28, borderRadius: radii.lg, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" }}>
        <ServiceIcon icon={service.icon} size={16} color={colors.brand600} />
      </View>
      <Text size="sm" weight="medium">
        {service.name}
      </Text>
      <Pressable onPress={() => goTo(SERVICE)} accessibilityRole="button" accessibilityLabel="Change service" hitSlop={12} testID="wizard-change-service">
        <Text size="sm" weight="medium" color="brand700">
          Change
        </Text>
      </Pressable>
    </View>
  ) : null;

  const sendLabel = preferredPro
    ? `Send to ${preferredPro.contactName.split(" ")[0]}`
    : emergency
      ? "Get help now"
      : booking === "visit"
        ? "See who's available"
        : "Get quotes";

  const footer = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      {step > SERVICE ? (
        <Button variant="secondary" icon={ArrowLeft} onPress={() => goTo(step - 1)} disabled={submitting} testID="wizard-back">
          Back
        </Button>
      ) : null}
      {step < CHECK ? (
        <Button onPress={next} style={{ flex: 1 }} testID="wizard-continue">
          Continue
        </Button>
      ) : (
        <Button
          variant={emergency ? "danger" : "brand"}
          icon={Check}
          onPress={submit}
          loading={submitting}
          loadingText="Sending..."
          style={{ flex: 1 }}
          testID="wizard-send"
        >
          {sendLabel}
        </Button>
      )}
    </View>
  );

  return (
    <Screen scrollRef={scroller} footer={footer} gap={24} testID="wizard">
      {emergency ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, borderRadius: radii["2xl"], backgroundColor: colors.red600, paddingHorizontal: 16, paddingVertical: 12 }}>
          <Siren size={16} color={colors.white} />
          <Text size="sm" weight="medium" style={{ flex: 1, color: colors.white }}>
            Emergency request: pros nearby see it marked as urgent.
          </Text>
        </View>
      ) : null}

      <Progress step={step} />

      {stepError ? <Notice tone="error">{stepError}</Notice> : null}

      {step === SERVICE ? (
        <>
          <Title>{emergency ? "What's the emergency?" : "What do you need?"}</Title>
          <View style={{ gap: 8 }}>
            <ServiceSearchField
              label="Search for a service"
              value={search}
              onChange={changeSearch}
              onSubmit={submitSearch}
              submitOnPick
              error={errors.search}
              testID="wizard-what"
            />
            {searchNote ? (
              <Text size="sm" color="inkSoft" testID="wizard-search-note">
                {searchNote}
              </Text>
            ) : null}
          </View>

          {service ? (
            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10, borderRadius: radii["2xl"], backgroundColor: colors.brand50, paddingHorizontal: 16, paddingVertical: 12 }}>
              <View style={{ paddingTop: 2 }}>
                <Check size={16} color={colors.brand600} />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text size="sm" testID="wizard-selected">
                  Selected: <Text size="sm" weight="semibold">{service.name}</Text>
                  {preferredPro ? <Text size="sm" color="inkSoft">{` with ${preferredPro.name}`}</Text> : null}
                </Text>
                {preferredPro ? (
                  <Pressable onPress={askEveryone} accessibilityRole="button" hitSlop={8} style={{ alignSelf: "flex-start" }}>
                    <Text size="sm" weight="medium" color="brand700">
                      Ask all pros instead
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ) : null}

          <View style={{ gap: 16 }}>
            <Text size="sm" weight="semibold">
              Or choose a service
            </Text>
            {emergency ? (
              <ServiceGroupTiles title="Emergency call-outs" list={catalog.services.filter((s) => s.emergency)} selected={draft.service} onPick={pickTile} />
            ) : null}
            {groups.map((g) => (
              <ServiceGroupTiles key={g.slug} title={g.name} list={servicesInGroup(catalog, g.slug)} selected={draft.service} onPick={pickTile} />
            ))}
          </View>
        </>
      ) : null}

      {step === DETAILS && service ? (
        <>
          <StepTitle tag={serviceTag}>
            {listing ? "Your booking" : booking === "visit" ? "What do you need done?" : booking === "quote" ? "What's the job?" : "What's the problem?"}
          </StepTitle>
          {listing ? (
            <View style={{ gap: 8, borderRadius: radii["2xl"], borderWidth: 1, borderColor: colors.brand200, backgroundColor: colors.brand50, padding: 16 }} testID="wizard-listing">
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 16 }}>
                <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                  <Text weight="semibold">{listing.name}</Text>
                  {preferredPro ? <Text size="sm">{preferredPro.name}</Text> : null}
                  {listing.description ? (
                    <Text size="sm" color="inkSoft">
                      {listing.description}
                    </Text>
                  ) : null}
                  {listing.duration ? (
                    <Text size="sm" color="inkSoft">
                      {listing.duration}
                    </Text>
                  ) : null}
                </View>
                <Text size="xl" weight="semibold">
                  {listingPrice(listing)}
                </Text>
              </View>
              <Pressable onPress={() => chooseService(service, { problem: "" })} accessibilityRole="button" hitSlop={8} style={{ alignSelf: "flex-start" }}>
                <Text size="sm" weight="medium" color="brand700">
                  Not quite right? Describe what you need instead
                </Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Chips
                options={service.problems.map((p) => ({ value: p, label: p }))}
                value={draft.problem || null}
                onChange={(problem) => update({ problem: problem ?? "" })}
              />
              <ListingChoices
                catalog={catalog}
                list={listingsFor(catalog, service, preferredPro)}
                showBusiness={!preferredPro}
                open={booking === "visit"}
                onPick={(l) => chooseService(service, { listingId: l.id })}
              />
            </>
          )}

          <TextField
            label={`Tell the ${proNoun(service)} more`}
            hint={detailHints[service.slug] ?? bookingHints[booking]}
            value={draft.description}
            onChangeText={(description) => update({ description })}
            placeholder="In your own words"
            multiline
            error={errors.details}
            testID="wizard-details"
          />

          <Field label="Photos" hint={photoHints[booking]} error={errors.photos}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {draft.photos.map((src, i) => (
                <View key={i} style={{ width: "31%", aspectRatio: 1, borderRadius: radii.xl, overflow: "hidden", backgroundColor: colors.canvas }}>
                  <Image source={{ uri: src }} accessibilityLabel={`Photo ${i + 1}`} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
                  <Pressable
                    onPress={() => update({ photos: draft.photos.filter((_, j) => j !== i) })}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove photo ${i + 1}`}
                    hitSlop={8}
                    style={{ position: "absolute", top: 6, right: 6, width: 28, height: 28, borderRadius: 14, backgroundColor: "rgba(18, 24, 38, 0.7)", alignItems: "center", justifyContent: "center" }}
                  >
                    <X size={16} color={colors.white} />
                  </Pressable>
                </View>
              ))}
            </View>
            {addingPhotos ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: draft.photos.length ? 12 : 0 }}>
                <ActivityIndicator color={colors.brand500} />
                <Text size="sm" color="inkSoft">
                  Adding photos...
                </Text>
              </View>
            ) : draft.photos.length < MAX_PHOTOS ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: draft.photos.length ? 12 : 0 }}>
                <Button size="sm" variant="secondary" icon={Camera} onPress={() => takePhotos("camera")} testID="wizard-camera">
                  Take a photo
                </Button>
                <Button size="sm" variant="secondary" icon={Images} onPress={() => takePhotos("library")} testID="wizard-gallery">
                  Choose from gallery
                </Button>
              </View>
            ) : null}
            {draft.photos.length > 0 ? (
              <Text size="xs" color="inkSoft" style={{ marginTop: 8 }}>
                {draft.photos.length} of {MAX_PHOTOS} photos
              </Text>
            ) : null}
          </Field>
        </>
      ) : null}

      {step === WHEN && service && booking === "callout" ? (
        <>
          <StepTitle tag={serviceTag}>How soon do you need someone?</StepTitle>
          <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
            {urgencyChoices(service).map((u) => (
              <Choice
                key={u.value}
                selected={draft.urgency === u.value}
                onPress={() => update({ urgency: u.value })}
                title={u.label}
                detail={u.detail}
                icon={u.value === "emergency" ? <Siren size={20} color={colors.red600} /> : undefined}
              />
            ))}
          </View>
          {!emergency ? (
            <Chips label="Preferred time" options={timeWindows.map((w) => ({ value: w, label: w }))} value={draft.timeWindow} onChange={(w) => w && update({ timeWindow: w })} required />
          ) : null}
          <FieldError error={errors.when} />
        </>
      ) : null}

      {step === WHEN && service && booking === "visit" ? (
        <>
          <StepTitle tag={serviceTag}>When should they come?</StepTitle>
          <Chips
            label="How often?"
            options={frequencyOptions.map((f) => ({ value: f.value, label: f.label }))}
            value={draft.frequency}
            onChange={(frequency) => frequency && update({ frequency })}
            required
          />
          <Field label={draft.frequency === "once" ? "Date" : "First visit"} error={errors.when}>
            <DayPicker value={draft.date} onChange={(date) => update({ date })} />
          </Field>
          {listing?.duration ? (
            <Field label="How long?">
              <Text size="sm" color="inkSoft">
                {listing.duration}, as listed.
              </Text>
            </Field>
          ) : (
            <Chips
              label="How long?"
              options={visitHourOptions(service).map((h) => ({ value: String(h), label: hoursText(h) }))}
              value={String(draft.hours)}
              onChange={(h) => h && update({ hours: Number(h) })}
              required
            />
          )}
          <VisitPriceHint service={service} hours={draft.hours} frequency={draft.frequency} listing={listing} />
        </>
      ) : null}

      {step === WHEN && service && booking === "quote" ? (
        <>
          <StepTitle tag={serviceTag}>When do you want it done?</StepTitle>
          <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
            {timeframeOptions.map((u) => (
              <Choice key={u.value} selected={draft.urgency === u.value} onPress={() => update({ urgency: u.value })} title={u.label} detail={u.detail} />
            ))}
          </View>
          <Chips
            label={fixed ? "Best time to start" : "Best time for a site visit"}
            options={timeWindows.map((w) => ({ value: w, label: w }))}
            value={draft.timeWindow}
            onChange={(w) => w && update({ timeWindow: w })}
            required
          />
          <FieldError error={errors.when} />
          <InfoBox icon={Info}>
            {fixed
              ? `This has a listed price, so no site visit should be needed. ${preferredPro?.name ?? `Your ${proNoun(service)}`} confirms the start time.`
              : `A ${proNoun(service)} may need to visit to measure up before giving a final price. You agree a time once you pick a quote.`}
          </InfoBox>
        </>
      ) : null}

      {step === WHERE ? (
        <>
          <StepTitle tag={serviceTag}>{booking === "visit" ? "Where do they need to come?" : "Where should the pro come?"}</StepTitle>
          <View style={{ gap: 6 }}>
            <LocationField label="Suburb or area" value={draft.location} onChange={changeLocation} error={errors.location} testID="wizard-where" />
            {label && !placeName ? (
              <Text size="sm" color="amber700">
                We can&apos;t place “{label}” on the map yet. Add your suburb so we can find {plural} near you, or carry on and we&apos;ll ask {plural} across {site.city}.
              </Text>
            ) : placeName ? (
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 4 }}>
                <View style={{ paddingTop: 3 }}>
                  <MapPin size={14} color={colors.inkSoft} />
                </View>
                <Text size="sm" color="inkSoft" style={{ flex: 1 }} testID="wizard-place">
                  We&apos;ll look for {plural} near {placeName}.
                </Text>
              </View>
            ) : null}
          </View>
          <TextField
            label="Street address"
            hint="Only shared with the pro whose quote you accept."
            value={draft.address}
            onChangeText={(address) => update({ address })}
            placeholder="12 Main Road"
            autoComplete="street-address"
            textContentType="fullStreetAddress"
            error={errors.address}
            testID="wizard-address"
          />
          <TextField
            label="Access notes"
            hint="Gate code, parking, pets, which unit."
            value={draft.accessNotes}
            onChangeText={(accessNotes) => update({ accessNotes })}
            placeholder="Ring the intercom at gate 2. Friendly dog."
            multiline
            testID="wizard-access"
          />
        </>
      ) : null}

      {step === CONTACT ? (
        <>
          <StepTitle tag={serviceTag} subtitle="Only shared with the pro you book, so they can call you.">
            How can they reach you?
          </StepTitle>
          <TextField
            label="Your name"
            value={draft.name}
            onChangeText={(name) => update({ name })}
            autoComplete="name"
            textContentType="name"
            autoCapitalize="words"
            error={errors.name}
            testID="wizard-name"
          />
          <TextField
            label="Mobile number"
            value={draft.phone}
            onChangeText={(phone) => update({ phone })}
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            placeholder="082 123 4567"
            error={errors.phone}
            testID="wizard-phone"
          />
        </>
      ) : null}

      {step === CHECK && service ? (
        <>
          <StepTitle tag={serviceTag}>Check your request</StepTitle>
          <View style={{ borderRadius: radii["2xl"], borderWidth: 1, borderColor: colors.line }} testID="wizard-summary">
            <Row label="Service">{service.name}</Row>
            <Row label={booking === "callout" ? "Problem" : booking === "quote" ? "Job" : "What"}>
              {listing ? `${listing.name} (${listingPrice(listing)})` : draft.problem || "Described below"}
            </Row>
            {draft.description.trim() ? <Row label="Details">{draft.description.trim()}</Row> : null}
            <Row label="Photos">{draft.photos.length ? `${draft.photos.length} added` : "None"}</Row>
            <Row label="When">{whenPreview()}</Row>
            <Row label="Where">
              {draft.address.trim()}, {buildRequest().location.label}
            </Row>
            {draft.accessNotes.trim() ? <Row label="Access">{draft.accessNotes.trim()}</Row> : null}
            <Row label="Contact">
              {draft.name.trim()}, {draft.phone.trim()}
            </Row>
            {preferredPro ? (
              <Row label="Sent to">
                <View style={{ gap: 4 }}>
                  <Text size="sm" weight="medium">
                    {preferredPro.name}
                  </Text>
                  {!listing ? (
                    <Pressable onPress={askEveryone} accessibilityRole="button" hitSlop={8} style={{ alignSelf: "flex-start" }} testID="wizard-ask-all">
                      <Text size="sm" weight="medium" color="brand700">
                        Ask all pros instead
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </Row>
            ) : null}
          </View>
          <View style={{ gap: 8 }}>
            <Text size="sm" color="inkSoft" testID="wizard-reach">
              {preferredPro
                ? `Only ${preferredPro.name} sees this. They confirm the price and time, and nothing is booked until you accept. You can ask other pros too at any time.`
                : reach === 0
                  ? `No ${plural} cover your area yet. We'll keep your request open and new ${plural} who join will see it.`
                  : booking === "visit"
                    ? `${reach} ${reach === 1 ? proNoun(service) : plural} near you will see this and reply with their price. Nothing is booked until you accept one.`
                    : booking === "quote"
                      ? `${reach} local ${reach === 1 ? proNoun(service) : plural} will see this and can send estimates. The final price is confirmed before any work starts.`
                      : `${reach} local ${reach === 1 ? proNoun(service) : plural} will see this and can send quotes. Nothing is booked until you accept one.`}
            </Text>
            <Text size="sm" color="inkSoft">
              You pay the pro directly once the work is done.
            </Text>
            <Text size="xs" color="inkSoft">
              Only the pro you book gets your name, number and address. See our <PrivacyLink size="xs" />.
            </Text>
          </View>
          {submitError ? (
            <Notice tone="error" title="Your request wasn't sent">
              {submitError}
            </Notice>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

function ServiceGroupTiles({ title, list, selected, onPick }: { title: string; list: Service[]; selected: string; onPick: (s: Service) => void }) {
  if (!list.length) return null;
  const rows: Service[][] = [];
  for (let i = 0; i < list.length; i += 2) rows.push(list.slice(i, i + 2));
  return (
    <View style={{ gap: 8 }}>
      <Text size="xs" weight="semibold" color="inkSoft" accessibilityRole="header" style={{ textTransform: "uppercase", letterSpacing: 0.6 }}>
        {title}
      </Text>
      {rows.map((row) => (
        <View key={row[0].slug} style={{ flexDirection: "row", gap: 8 }}>
          {row.map((s) => {
            const on = s.slug === selected;
            return (
              <Pressable
                key={s.slug}
                onPress={() => onPick(s)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                testID={`tile-${s.slug}`}
                style={({ pressed }) => ({
                  flex: 1,
                  minHeight: 56,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  padding: 10,
                  borderRadius: radii.xl,
                  borderWidth: on ? 2 : 1,
                  margin: on ? 0 : 1,
                  borderColor: on ? colors.brand500 : pressed ? "rgba(18, 24, 38, 0.3)" : colors.line,
                  backgroundColor: on ? colors.brand50 : colors.white,
                })}
              >
                <View style={{ width: 32, height: 32, borderRadius: radii.lg, backgroundColor: on ? colors.white : colors.canvas, alignItems: "center", justifyContent: "center" }}>
                  <ServiceIcon icon={s.icon} size={16} color={on ? colors.brand600 : colors.inkSoft} />
                </View>
                <Text size="sm" weight="medium" style={{ flex: 1, lineHeight: 18 }}>
                  {s.name}
                </Text>
              </Pressable>
            );
          })}
          {row.length === 1 ? <View style={{ flex: 1 }} /> : null}
        </View>
      ))}
    </View>
  );
}

// Listings to book instead of describing the job.
function ListingChoices({
  catalog,
  list,
  showBusiness,
  open: startOpen,
  onPick,
}: {
  catalog: Catalog;
  list: Listing[];
  showBusiness: boolean;
  open: boolean;
  onPick: (listing: Listing) => void;
}) {
  const [open, setOpen] = useState(startOpen);
  if (!list.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        hitSlop={8}
        style={{ flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", minHeight: 32 }}
        testID="wizard-listings-toggle"
      >
        <Text size="sm" weight="medium" color="brand700">
          Or book a listed service
        </Text>
        {open ? <ChevronUp size={16} color={colors.brand700} /> : <ChevronDown size={16} color={colors.brand700} />}
      </Pressable>
      {open
        ? list.map((l) => {
            const details = [showBusiness ? businessOf(catalog, l)?.name : undefined, l.duration].filter(Boolean);
            return (
              <Pressable
                key={l.id}
                onPress={() => onPick(l)}
                accessibilityRole="button"
                testID={`wizard-listing-${l.id}`}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  paddingHorizontal: 16,
                  paddingVertical: 12,
                  borderRadius: radii.xl,
                  borderWidth: 1,
                  borderColor: pressed ? "rgba(18, 24, 38, 0.3)" : colors.line,
                })}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text size="sm" weight="medium">
                    {l.name}
                  </Text>
                  {details.length > 0 ? (
                    <Text size="xs" color="inkSoft" numberOfLines={1}>
                      {details.join(" · ")}
                    </Text>
                  ) : null}
                </View>
                <Text size="sm" weight="semibold">
                  {listingPrice(l)}
                </Text>
              </Pressable>
            );
          })
        : null}
    </View>
  );
}

// What a visit costs, when the listing being booked says.
function VisitPriceHint({ service, hours, frequency, listing }: { service: Service; hours: number; frequency: VisitFrequency; listing?: Listing }) {
  const perMonth = frequencyOptions.find((f) => f.value === frequency)?.perMonth ?? 0;
  const price = listing?.price ?? null;
  const perVisit = price === null || !listing ? null : listing.priceType === "hourly" ? price * hours : price;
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
  return <InfoBox icon={Info}>{`${text} You pay your pro directly after each visit.`}</InfoBox>;
}

// A step's heading, with the chosen service (and "Change") above it.
function StepTitle({ tag, subtitle, children }: { tag: ReactNode; subtitle?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      {tag}
      <Title subtitle={subtitle}>{children}</Title>
    </View>
  );
}

function Progress({ step }: { step: number }) {
  return (
    <View style={{ gap: 8 }} accessibilityRole="progressbar" accessibilityLabel={`Step ${step + 1} of ${steps.length}: ${steps[step]}`}>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {steps.map((s, i) => (
          <View key={s} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i <= step ? colors.brand500 : colors.line }} />
        ))}
      </View>
      <Text size="xs" color="inkSoft">
        Step {step + 1} of {steps.length} · <Text size="xs" weight="semibold">{steps[step]}</Text>
      </Text>
    </View>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: label === "Service" ? 0 : 1, borderTopColor: colors.line }}>
      <Text size="sm" color="inkSoft" style={{ width: 72 }}>
        {label}
      </Text>
      <View style={{ flex: 1, minWidth: 0 }}>
        {typeof children === "string" || Array.isArray(children) ? (
          <Text size="sm" weight="medium">
            {children}
          </Text>
        ) : (
          children
        )}
      </View>
    </View>
  );
}
