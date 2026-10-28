// The request form in three steps, like the website's
// src/app/request/request-wizard.tsx: what they need and where, the
// business they choose, then the details that go to it.
//
// Continue is never greyed out: it checks the step when pressed, shows what's
// missing under the field and moves to the first problem. The header's back
// arrow (and Android's back button) steps back like the Back button, and
// leaving from the first step after getting further asks first. A signed-in
// customer's name, number and address are filled in from their account.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Image, Pressable, View, type LayoutChangeEvent, type TextInputInstance, type ScrollViewInstance } from "react-native";
import * as Crypto from "expo-crypto";
import { router } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { ArrowLeft, Camera, Check, ChevronDown, ChevronUp, Images, Siren, UserRound, X } from "lucide-react-native";
import type { RequestInput } from "@shared/api/contract";
import { formatMoney, site } from "@shared/config";
import { businessOf, getBusiness, getListing, getService, groups, offers, pricesFor, proNoun, servicesInGroup } from "@shared/data";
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
} from "@shared/jobs";
import { getPlace, locationFromText, placeAt, resolvePlace } from "@shared/places";
import { listingPrice } from "@shared/prices";
import { matchServices } from "@shared/search";
import type { Business, Catalog, Listing, LocationValue, Service, Urgency, VisitFrequency } from "@shared/types";
import {
  Button,
  Card,
  Chips,
  Choice,
  confirm,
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
  useLargeText,
  type ServiceSearchValue,
} from "@/components/ui";
import { PrivacyButton } from "@/components/privacy-link";
import { ApiError, api, errorMessage } from "@/lib/api";
import { isCustomer, useAuth } from "@/lib/auth";
import { useCatalog } from "@/lib/catalog";
import { addMyRequest, syncAccountRequests } from "@/lib/my-requests";
import { jobHref, readLocation } from "@/lib/routes";
import { colors, radii } from "@/lib/theme";
import { BusinessChoice, type ChosenBusiness } from "./business-choice";
import { DayPicker } from "./day-picker";
import { ServiceTiles, topServices } from "./parts";
import { addPhotos, MAX_PHOTOS } from "./photos";
import { loadContact, saveContact, type SavedContact } from "./saved-contact";

const steps = ["What and where", "Choose", "Your details"] as const;
const [SERVICE, CHOOSE, DETAILS] = [0, 1, 2];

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
  email: string; // optional, for guests: news about the request by email
  preferredPro?: string; // the chosen business's slug
};

// The fields a message can be shown on, in the order they appear.
const fieldOrder = ["search", "location", "business", "details", "photos", "when", "address", "name", "phone", "email"] as const;
type FieldName = (typeof fieldOrder)[number];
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
  email: "email",
  preferredPro: "business",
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

const detailExamples = {
  callout: "For example: The kitchen tap drips all night.",
  visit: "For example: 3 bedrooms, 2 bathrooms, and some ironing.",
  quote: "For example: Paint 2 bedrooms, about 4 by 4 metres each.",
};

const photoHints = {
  callout: "Photos help them see the problem and bring the right parts.",
  visit: "Photos of the space help them plan the time.",
  quote: "Photos help them understand the job, sometimes without a site visit.",
};

// The step and field for a message the API sent back (it checks the same
// things as this form, with the same words).
const serverMessages: [RegExp, number, FieldName?][] = [
  [/^Choose a service/, SERVICE, "search"],
  [/suburb or area/, SERVICE, "location"],
  [/^Choose the|doesn't offer/, CHOOSE, "business"],
  [/no longer listed/, DETAILS],
  [/^Tell us a little/, DETAILS, "details"],
  [/photo/i, DETAILS, "photos"],
  [/^Choose when|^Pick a date|^Choose how soon|emergency call-outs/, DETAILS, "when"],
  [/street address/, DETAILS, "address"],
  [/^Add your name/, DETAILS, "name"],
  [/mobile number/, DETAILS, "phone"],
  [/email address/, DETAILS, "email"],
];

const serverFields: Record<string, [number, FieldName?]> = {
  service: [SERVICE, "search"],
  location: [SERVICE, "location"],
  pro: [CHOOSE, "business"],
  listing: [DETAILS],
  problem: [DETAILS, "details"],
  description: [DETAILS, "details"],
  photos: [DETAILS, "photos"],
  urgency: [DETAILS, "when"],
  timeWindow: [DETAILS, "when"],
  visit: [DETAILS, "when"],
  address: [DETAILS, "address"],
  accessNotes: [DETAILS],
  name: [DETAILS, "name"],
  phone: [DETAILS, "phone"],
  email: [DETAILS, "email"],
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
  return `“${q}” isn't one of our listed services, so you can choose from pros who take on odd jobs. Prefer a specific service? Pick one below.`;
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
    email: "",
    preferredPro: pro && service && offers(pro, service.slug) ? pro.slug : undefined,
  };
  const search: ServiceSearchValue = service && q ? { q, service: service.slug } : { q };
  // A link that already says the service and where goes straight to the
  // businesses.
  return { draft, note, search, step: fromUrl && draft.location.label.trim() ? CHOOSE : SERVICE };
}

export function RequestWizard({ params }: { params: URLSearchParams }) {
  const catalog = useCatalog();
  const largeText = useLargeText();
  const { account } = useAuth();
  const customer = isCustomer(account) ? account : null;
  const scroller = useRef<ScrollViewInstance>(null);
  const [init] = useState(() => initialState(params, catalog));
  const [step, setStep] = useState(init.step);
  // The furthest step reached, so leaving after that asks first.
  const [furthest, setFurthest] = useState(init.step);
  const [draft, setDraft] = useState(init.draft);
  const [search, setSearch] = useState(init.search);
  const [searchNote, setSearchNote] = useState(init.note);
  const [allServices, setAllServices] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  // The field to move to after showing what's missing.
  const [focusOn, setFocusOn] = useState<{ field: FieldName } | null>(null);
  // A message from the API about this step, shown at its top.
  const [stepError, setStepError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // The name and number from the last request on this phone.
  const [lastContact, setLastContact] = useState<SavedContact | null>(null);
  // The request last sent and its key: sending the same again reuses the
  // key, so one that arrived but whose answer was lost isn't made twice.
  const sent = useRef<{ body: string; key: string } | null>(null);
  // Fields the person has changed, which filling in from the account leaves alone.
  const touched = useRef(new Set<keyof Draft>());
  // Where each field sits in the scrolling content, and the text boxes.
  const positions = useRef<Partial<Record<FieldName, number>>>({});
  const inputs = useRef<Partial<Record<FieldName, TextInputInstance | null>>>({});
  // Set once the request is sent, so moving on to it isn't held up.
  const leaving = useRef(false);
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
  // Where the businesses to choose from are measured from.
  const where = point ?? typedPlace;
  // The price shown for the chosen business: the listing booked, or its first.
  const chosenPrice = listing ?? (preferredPro && service ? pricesFor(catalog, preferredPro, service.slug)[0] : undefined);

  // What was filled in for them, to say so.
  const saved = customer?.customer;
  const contactFromAccount =
    customer !== null && ((customer.name.trim() !== "" && draft.name.trim() === customer.name.trim()) || (!!saved?.phone && draft.phone === saved.phone));
  const contactFromLast =
    !contactFromAccount && lastContact !== null && (draft.name || draft.phone) !== "" && draft.name === lastContact.name && draft.phone === lastContact.phone;
  const addressFromAccount = !!saved?.address && draft.address === saved.address;

  // The name and number from the last request on this phone.
  useEffect(() => {
    void loadContact().then((last) => {
      if (!last) return;
      setLastContact(last);
      setDraft((d) => ({ ...d, name: d.name || last.name, phone: d.phone || last.phone }));
    });
  }, []);

  // A signed-in customer's details from their account, ahead of the last
  // request's. Fields they've changed are left alone, and all stay editable.
  useEffect(() => {
    if (!customer) return;
    const details = customer.customer;
    setDraft((d) => {
      const t = touched.current;
      const patch: Partial<Draft> = {};
      if (!t.has("name") && customer.name.trim()) patch.name = customer.name.trim();
      if (!t.has("phone") && details?.phone) patch.phone = details.phone;
      if (details?.address && !t.has("address") && !t.has("location")) {
        // The saved address only where it fits the suburb already chosen.
        if (!d.location.label.trim()) Object.assign(patch, { location: details.location, address: details.address });
        else if (normalize(d.location.label) === normalize(details.location.label)) patch.address = details.address;
      }
      return { ...d, ...patch };
    });
  }, [customer]);

  // Each step starts at the top.
  useEffect(() => {
    scroller.current?.scrollTo({ y: 0, animated: false });
  }, [step]);

  // Move to the first field with a problem, once it's on screen.
  useEffect(() => {
    if (!focusOn) return;
    const timer = setTimeout(() => {
      const y = positions.current[focusOn.field];
      if (y !== undefined) scroller.current?.scrollTo({ y: Math.max(0, y - 24), animated: true });
      inputs.current[focusOn.field]?.focus();
    }, 80);
    return () => clearTimeout(timer);
  }, [focusOn]);

  // The header's back arrow and Android's back button step back through the
  // form; from the first step, after getting further, they ask first.
  usePreventRemove(step > SERVICE || furthest > SERVICE, ({ repeat }) => {
    if (leaving.current) {
      repeat();
      return;
    }
    if (step > SERVICE) {
      back();
      return;
    }
    void confirm({
      title: "Leave your request?",
      message: "What you've filled in will be lost.",
      confirmText: "Leave",
      cancelText: "Keep editing",
      destructive: true,
    }).then((ok) => {
      if (ok) repeat();
    });
  });

  const at = (field: FieldName) => (e: LayoutChangeEvent) => {
    positions.current[field] = e.nativeEvent.layout.y;
  };
  const inputRef = (field: FieldName) => (el: TextInputInstance | null) => {
    inputs.current[field] = el;
  };

  function update(patch: Partial<Draft>) {
    for (const key of Object.keys(patch)) touched.current.add(key as keyof Draft);
    setDraft((d) => ({ ...d, ...patch }));
    setStepError(null);
    const fixedFields = Object.keys(patch).map((k) => fieldOf[k as keyof Draft]);
    if (fixedFields.some(Boolean)) setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !fixedFields.includes(k as FieldName))));
  }

  function goTo(next: number) {
    // The day a visit is for starts as tomorrow, ready to change.
    if (next === DETAILS && booking === "visit") setDraft((d) => (!d.date || d.date < today ? { ...d, date: tomorrow() } : d));
    setStep(next);
    setFurthest((f) => Math.max(f, next));
    setErrors({});
    setStepError(null);
    setSubmitError(null);
  }

  function back() {
    goTo(Math.max(SERVICE, step - 1));
  }

  function showProblems(problems: Errors) {
    setErrors(problems);
    const first = fieldOrder.find((f) => problems[f]);
    if (first) setFocusOn({ field: first });
  }

  function chooseService(s: Service, pick: { listingId?: string; problem?: string; preferredPro?: string } = {}) {
    setErrors((e) => ({ ...e, search: undefined }));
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

  // A business (and maybe one of its prices) from the Choose step, which
  // then goes straight on to the details.
  function chooseBusiness(choice: ChosenBusiness) {
    const picked = getListing(catalog, choice.listingId);
    const own = picked && businessOf(catalog, picked)?.slug === choice.slug ? picked : undefined;
    // Keep a listing booked earlier when it is this business's own.
    const kept = !own && listing && businessOf(catalog, listing)?.slug === choice.slug ? listing : undefined;
    const booked = own ?? kept;
    update({
      preferredPro: choice.slug,
      listingId: booked?.id,
      problem: booked ? "" : draft.problem,
      hours: (booked && hoursFromDuration(booked.duration)) || draft.hours,
    });
    goTo(DETAILS);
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
    if (!(value.service && getService(catalog, value.service))) matchTyped(value);
  }

  function pickTile(s: Service) {
    setSearchNote(null);
    setSearch({ q: s.name, service: s.slug });
    chooseService(s);
    // On to the suburb, at the top.
    scroller.current?.scrollTo({ y: Math.max(0, (positions.current.location ?? 0) - 24), animated: true });
  }

  // What's missing on a step, in the website's words.
  function problemsOn(at: number): Errors | null {
    const e: Errors = {};
    if (at === SERVICE) {
      if (!service && !search.q.trim()) e.search = "Choose a service first.";
      if (!label) e.location = "Add your suburb or area.";
    }
    if (at === CHOOSE && !(preferredPro && service && offers(preferredPro, service.slug))) {
      e.business = `Choose the ${service ? proNoun(service) : "business"} to send your request to.`;
    }
    if (at === DETAILS) {
      if (!listing && !draft.problem && draft.description.trim().length < 3) e.details = "Tell us a little about what you need.";
      if (booking === "visit") {
        if (!draft.date || !draft.hours) e.when = "Choose when they should come.";
        else if (draft.date < today) e.when = "Pick a date from today onwards.";
      } else if (!draft.urgency) e.when = "Choose how soon you need it.";
      if (!draft.address.trim()) e.address = "Add your street address. Only the business you choose sees it.";
      if (!draft.name.trim()) e.name = "Add your name.";
      if (draft.phone.replace(/\D/g, "").length < 9) e.phone = "Add a mobile number the pro can reach you on.";
      const email = draft.email.trim();
      if (!customer && email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = "Check your email address, or leave it empty.";
    }
    return Object.keys(e).length ? e : null;
  }

  function next() {
    const problems = problemsOn(step);
    if (problems) {
      showProblems(problems);
      return;
    }
    if (step === SERVICE) {
      // Text typed but not picked from the list (even after picking a
      // service earlier) decides the service.
      if (search.q.trim() && !search.service && !matchTyped(search)) return;
      if (!hasCoords && typedPlace) setDraft((d) => ({ ...d, location: locationFromText(label) ?? d.location }));
    }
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
      email: customer ? undefined : draft.email.trim() || undefined,
    };
  }

  async function submit() {
    if (!service || submitting) return;
    // The earlier steps can't be skipped, but check them once more.
    const stuck = [SERVICE, CHOOSE].find((s) => problemsOn(s));
    if (stuck !== undefined) return goTo(stuck);
    const problems = problemsOn(DETAILS);
    if (problems) return showProblems(problems);
    setSubmitError(null);
    setSubmitting(true);
    const request = buildRequest();
    const body = JSON.stringify(request);
    if (sent.current?.body !== body) sent.current = { body, key: Crypto.randomUUID() };
    try {
      // Signed in, the request is saved to the account too.
      const { id } = await api.createRequest({ ...request, key: sent.current.key });
      await Promise.all([
        addMyRequest({ id, title: requestTitle(request, listing), service: service.slug, createdAt: new Date().toISOString() }),
        saveContact({ name: request.name, phone: request.phone }),
      ]);
      // Refresh the account's list, so the request page shows it's saved there.
      if (customer) await syncAccountRequests().catch(() => {});
      leaving.current = true;
      router.replace(`${jobHref(id)}?new=1`);
    } catch (e) {
      setSubmitting(false);
      const message = errorMessage(e);
      const place = errorPlace(e);
      if (place && place.step !== DETAILS) {
        // Back to the step it's about, with the message there.
        goTo(place.step);
        setStepError(message);
        if (place.field) showProblems({ [place.field]: message });
      } else if (place?.field) {
        setStepError(message);
        showProblems({ [place.field]: message });
      } else {
        setSubmitError(message);
      }
    }
  }

  const serviceTag = service ? (
    <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 10 }}>
      <View style={{ width: 36, height: 36, borderRadius: radii.full, backgroundColor: colors.brand100, alignItems: "center", justifyContent: "center" }}>
        <ServiceIcon icon={service.icon} size={20} color={colors.brand700} />
      </View>
      <Text weight="bold" style={{ flexShrink: 1 }}>
        {service.name}
        {placeName ? <Text color="inkSoft">{` near ${placeName}`}</Text> : null}
      </Text>
      <Button variant="ghost" size="sm" onPress={() => goTo(SERVICE)} accessibilityLabel="Change service or area" testID="wizard-change-service">
        Change
      </Button>
    </View>
  ) : null;

  const sendLabel = emergency ? "Get help now" : preferredPro ? `Send to ${preferredPro.name}` : "Send my request";

  const mainButton =
    step === DETAILS ? (
      <Button
        size="lg"
        variant={emergency ? "danger" : "primary"}
        icon={emergency ? Siren : Check}
        onPress={submit}
        loading={submitting}
        loadingText="Sending…"
        fullWidth={largeText}
        style={largeText ? undefined : { flex: 1 }}
        testID="wizard-send"
      >
        {sendLabel}
      </Button>
    ) : step === CHOOSE && !preferredPro ? null : (
      <Button size="lg" onPress={next} fullWidth={largeText} style={largeText ? undefined : { flex: 1, paddingHorizontal: 16 }} testID="wizard-continue">
        {step === SERVICE ? `Show ${plural}` : `Continue with ${preferredPro?.name ?? "them"}`}
      </Button>
    );
  const backButton =
    step > SERVICE ? (
      <Button
        size={largeText ? "lg" : "md"}
        variant="secondary"
        icon={ArrowLeft}
        onPress={back}
        disabled={submitting}
        fullWidth={largeText}
        // As tall as the main button, and narrow, so the main one fits beside it.
        style={largeText ? undefined : { minHeight: 56, paddingHorizontal: 16 }}
        testID="wizard-back"
      >
        Back
      </Button>
    ) : null;
  const footer = largeText ? (
    <View style={{ gap: 8 }}>
      {mainButton}
      {backButton}
    </View>
  ) : (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      {backButton}
      {mainButton}
    </View>
  );

  // The services to pick from: the popular ones (the emergency ones in an
  // emergency), then the rest by group behind "See all".
  const firstTiles = emergency ? catalog.services.filter((s) => s.emergency) : topServices(catalog);
  const shown = new Set(firstTiles.map((s) => s.slug));

  return (
    <Screen scrollRef={scroller} footer={footer} gap={24} testID="wizard">
      {emergency ? (
        <Notice tone="alarm" icon={Siren} title="Emergency request" testID="wizard-emergency">
          The business you choose sees it marked as urgent.
        </Notice>
      ) : null}

      <Progress step={step} />

      {stepError ? <Notice tone="error">{stepError}</Notice> : null}

      {step === SERVICE ? (
        <>
          <Title>{emergency ? "What's the emergency?" : "What do you need, and where?"}</Title>
          <View style={{ gap: 8 }} onLayout={at("search")}>
            <ServiceSearchField
              label="What do you need help with?"
              value={search}
              onChange={changeSearch}
              onSubmit={submitSearch}
              submitOnPick
              error={errors.search}
              testID="wizard-what"
            />
            {searchNote ? (
              <Text color="inkSoft" testID="wizard-search-note">
                {searchNote}
              </Text>
            ) : null}
          </View>

          <View style={{ gap: 8 }} onLayout={at("location")}>
            <LocationField
              label="Your suburb"
              placeholder="For example: Claremont"
              value={draft.location}
              onChange={changeLocation}
              error={errors.location}
              locateButton
              testID="wizard-where"
            />
            {label && !placeName ? (
              <Text color="inkSoft">
                We can&apos;t place “{label}” on the map yet. Add your suburb so we can find {plural} near you, or carry on and we&apos;ll show you {plural} across {site.city}.
              </Text>
            ) : null}
          </View>

          {service ? (
            <Card tone="peach" padded style={{ borderWidth: 2, borderColor: colors.brand600 }}>
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
                <View style={{ paddingTop: 2 }}>
                  <Check size={22} color={colors.brand700} />
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                  <Text testID="wizard-selected">
                    Selected: <Text weight="bold">{service.name}</Text>
                    {placeName ? ` near ${placeName}` : null}
                  </Text>
                </View>
              </View>
            </Card>
          ) : null}

          <View style={{ gap: 12 }}>
            <Text size="lg" weight="bold" accessibilityRole="header">
              {emergency ? "Emergency call-outs" : "Or choose a service"}
            </Text>
            <ServiceTiles services={firstTiles} onPick={pickTile} selected={draft.service} testIDPrefix="tile" />
            <Button
              variant="secondary"
              icon={allServices ? ChevronUp : ChevronDown}
              iconPosition="end"
              onPress={() => setAllServices((open) => !open)}
              accessibilityHint={allServices ? "Hides the other services" : "Shows every service, by group"}
              fullWidth
              testID="wizard-all-services"
            >
              {allServices ? "Show fewer services" : `See all ${catalog.services.length} services`}
            </Button>
          </View>
          {allServices
            ? groups.map((g) => {
                const list = servicesInGroup(catalog, g.slug).filter((s) => !shown.has(s.slug));
                if (!list.length) return null;
                return (
                  <View key={g.slug} style={{ gap: 12 }}>
                    <Text size="lg" weight="bold" accessibilityRole="header">
                      {g.name}
                    </Text>
                    <ServiceTiles services={list} onPick={pickTile} selected={draft.service} testIDPrefix="tile" />
                  </View>
                );
              })
            : null}
        </>
      ) : null}

      {step === CHOOSE && service ? (
        <>
          <StepTitle tag={serviceTag} subtitle="Compare their prices, reviews and photos. Then add your details, and your request goes only to the one you choose.">
            {`Choose your ${proNoun(service)}`}
          </StepTitle>
          {errors.business ? (
            <View onLayout={at("business")}>
              <FieldError error={errors.business} />
            </View>
          ) : null}
          <BusinessChoice
            service={service}
            point={where}
            chosen={preferredPro ? { slug: preferredPro.slug, listingId: listing?.id } : undefined}
            onChoose={chooseBusiness}
          />
        </>
      ) : null}

      {step === DETAILS && service ? (
        <>
          <StepTitle tag={serviceTag}>Your details</StepTitle>
          {preferredPro ? (
            <Card tone="peach" padded testID="wizard-sending-to">
              <View style={{ gap: 4 }}>
                <Text size="sm" color="inkSoft">
                  Sending to
                </Text>
                <Text size="lg" weight="bold">
                  {preferredPro.name}
                </Text>
                <Text color="inkSoft" tabular>
                  {chosenPrice ? `${listing ? `${listing.name}: ` : ""}${listingPrice(chosenPrice)}` : "Price agreed with you"}
                </Text>
                <Button variant="ghost" size="sm" onPress={() => goTo(CHOOSE)} style={{ marginLeft: -12, alignSelf: "flex-start" }} testID="wizard-choose-again">
                  Choose someone else
                </Button>
              </View>
            </Card>
          ) : null}

          <SectionHeading>
            {listing ? "Your booking" : booking === "visit" ? "What do you need done?" : booking === "quote" ? "What's the job?" : "What's the problem?"}
          </SectionHeading>
          {listing ? (
            <Card padded testID="wizard-listing">
              <View style={{ gap: 8 }}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", justifyContent: "space-between", columnGap: 16, rowGap: 4 }}>
                  <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 180, gap: 4 }}>
                    <Text size="lg" weight="bold">
                      {listing.name}
                    </Text>
                    {listing.description ? <Text color="inkSoft">{listing.description}</Text> : null}
                    {listing.duration ? <Text color="inkSoft">{listing.duration}</Text> : null}
                  </View>
                  <Text size="xl" weight="bold" tabular>
                    {listingPrice(listing)}
                  </Text>
                </View>
                <Button variant="ghost" size="sm" onPress={() => chooseService(service, { problem: "" })} style={{ marginLeft: -12 }} testID="wizard-describe-instead">
                  Describe what you need instead
                </Button>
              </View>
            </Card>
          ) : (
            <>
              <Chips
                label="Choose the closest, or describe it below"
                options={service.problems.map((p) => ({ value: p, label: p }))}
                value={draft.problem || null}
                onChange={(problem) => update({ problem: problem ?? "" })}
              />
              {preferredPro ? (
                <ListingChoices
                  list={listingsFor(catalog, service, preferredPro)}
                  open={booking === "visit"}
                  onPick={(l) => chooseService(service, { listingId: l.id })}
                />
              ) : null}
            </>
          )}

          <View onLayout={at("details")}>
            <TextField
              ref={inputRef("details")}
              label={`Tell ${preferredPro?.name ?? `the ${proNoun(service)}`} more`}
              optional={Boolean(listing || draft.problem)}
              hint={detailHints[service.slug] ?? bookingHints[booking]}
              value={draft.description}
              onChangeText={(description) => update({ description })}
              placeholder={detailExamples[booking]}
              multiline
              error={errors.details}
              testID="wizard-details"
            />
          </View>

          <View onLayout={at("photos")}>
            <Field label="Photos" optional hint={photoHints[booking]} error={errors.photos}>
              {draft.photos.length ? (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {draft.photos.map((src, i) => (
                    <View key={i} style={{ width: "31%", aspectRatio: 1, borderRadius: radii.input, overflow: "hidden", backgroundColor: colors.sand }}>
                      <Image source={{ uri: src }} accessibilityLabel={`Photo ${i + 1}`} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
                      <Pressable
                        onPress={() => update({ photos: draft.photos.filter((_, j) => j !== i) })}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove photo ${i + 1}`}
                        hitSlop={4}
                        testID={`wizard-photo-${i}-remove`}
                        style={({ pressed }) => ({
                          position: "absolute",
                          top: 4,
                          right: 4,
                          width: 40,
                          height: 40,
                          borderRadius: radii.full,
                          backgroundColor: pressed ? colors.ink : "rgba(43, 32, 25, 0.78)",
                          alignItems: "center",
                          justifyContent: "center",
                        })}
                      >
                        <X size={20} color={colors.white} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}
              {addingPhotos ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: draft.photos.length ? 12 : 0 }}>
                  <ActivityIndicator color={colors.brand600} />
                  <Text color="inkSoft">Adding photos...</Text>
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
                <Text size="sm" color="inkSoft" tabular style={{ marginTop: 8 }}>
                  {draft.photos.length} of {MAX_PHOTOS} photos
                </Text>
              ) : null}
            </Field>
          </View>

          <SectionHeading divider>{booking === "callout" ? "How soon?" : booking === "visit" ? "When should they come?" : "When do you want it done?"}</SectionHeading>
          {booking === "callout" ? (
            <>
              <View accessibilityRole="radiogroup" style={{ gap: 10 }} onLayout={at("when")}>
                {urgencyChoices(service).map((u) => (
                  <Choice
                    key={u.value}
                    selected={draft.urgency === u.value}
                    onPress={() => update({ urgency: u.value })}
                    title={u.label}
                    detail={u.detail}
                    icon={u.value === "emergency" ? <Siren size={22} color={colors.danger} /> : undefined}
                  />
                ))}
              </View>
              <FieldError error={errors.when} />
              {!emergency ? (
                <Chips label="Preferred time" options={timeWindows.map((w) => ({ value: w, label: w }))} value={draft.timeWindow} onChange={(w) => w && update({ timeWindow: w })} required />
              ) : null}
            </>
          ) : null}
          {booking === "visit" ? (
            <>
              <Chips
                label="How often?"
                options={frequencyOptions.map((f) => ({ value: f.value, label: f.label }))}
                value={draft.frequency}
                onChange={(frequency) => frequency && update({ frequency })}
                required
              />
              <View onLayout={at("when")}>
                <Field label={draft.frequency === "once" ? "Date" : "First visit"} hint="Swipe sideways for more dates." error={errors.when}>
                  <DayPicker value={draft.date} onChange={(date) => update({ date })} />
                </Field>
              </View>
              {listing?.duration ? (
                <Field label="How long?">
                  <Text color="inkSoft">{listing.duration}, as listed.</Text>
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
              <VisitPriceHint service={service} hours={draft.hours} frequency={draft.frequency} listing={listing ?? chosenPrice} business={preferredPro?.name} />
            </>
          ) : null}
          {booking === "quote" ? (
            <>
              <View accessibilityRole="radiogroup" style={{ gap: 10 }} onLayout={at("when")}>
                {timeframeOptions.map((u) => (
                  <Choice key={u.value} selected={draft.urgency === u.value} onPress={() => update({ urgency: u.value })} title={u.label} detail={u.detail} />
                ))}
              </View>
              <FieldError error={errors.when} />
              <Chips
                label={fixed ? "Best time to start" : "Best time for a site visit"}
                options={timeWindows.map((w) => ({ value: w, label: w }))}
                value={draft.timeWindow}
                onChange={(w) => w && update({ timeWindow: w })}
                required
              />
              <Notice tone="info">
                {fixed
                  ? `This has a listed price, so no site visit should be needed. ${preferredPro?.name ?? `Your ${proNoun(service)}`} confirms the start time.`
                  : `${preferredPro?.name ?? `The ${proNoun(service)}`} may visit to measure up first, and agrees the price with you before any work starts.`}
              </Notice>
            </>
          ) : null}

          <SectionHeading divider>Where and who</SectionHeading>
          {addressFromAccount || contactFromAccount ? (
            <Notice tone="info" icon={UserRound} testID="wizard-filled-account">
              Filled in from your account. Change anything for this request.
            </Notice>
          ) : contactFromLast ? (
            <Notice tone="info" testID="wizard-filled-last">
              We filled in your name and number from your last request.
            </Notice>
          ) : null}
          <View onLayout={at("address")}>
            <TextField
              ref={inputRef("address")}
              label="Street address"
              hint={`In ${label || "your suburb"}. Only ${preferredPro?.name ?? "the business you choose"} sees it.`}
              value={draft.address}
              onChangeText={(address) => update({ address })}
              placeholder="For example: 12 Main Road"
              autoComplete="street-address"
              textContentType="fullStreetAddress"
              error={errors.address}
              testID="wizard-address"
            />
          </View>
          <TextField
            label="Access notes"
            optional
            hint="Gate code, parking, pets, which unit."
            value={draft.accessNotes}
            onChangeText={(accessNotes) => update({ accessNotes })}
            placeholder="For example: Ring the intercom at gate 2. Friendly dog."
            multiline
            testID="wizard-access"
          />
          <View onLayout={at("name")}>
            <TextField
              ref={inputRef("name")}
              label="Your name"
              value={draft.name}
              onChangeText={(name) => update({ name })}
              autoComplete="name"
              textContentType="name"
              autoCapitalize="words"
              error={errors.name}
              testID="wizard-name"
            />
          </View>
          <View onLayout={at("phone")}>
            <TextField
              ref={inputRef("phone")}
              label="Mobile number"
              hint="So they can call or WhatsApp you. Only they get it."
              value={draft.phone}
              onChangeText={(phone) => update({ phone })}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              placeholder="For example: 082 123 4567"
              error={errors.phone}
              testID="wizard-phone"
            />
          </View>
          {customer ? null : (
            <View onLayout={at("email")}>
              <TextField
                ref={inputRef("email")}
                label="Email"
                optional
                hint="We email you when they reply. Leave it empty to check in the app instead."
                value={draft.email}
                onChangeText={(email) => update({ email })}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                textContentType="emailAddress"
                error={errors.email}
                testID="wizard-email"
              />
            </View>
          )}

          <View style={{ gap: 8 }}>
            <Text testID="wizard-reach">
              {`${preferredPro?.name ?? `The ${proNoun(service)} you chose`} accepts it with a day and time, or lets you know they can't, and then you choose someone else. Call, WhatsApp or message them in the app whenever you like. You pay them directly once the work is done.`}
            </Text>
          </View>
          {customer ? (
            <Notice tone="leaf" testID="wizard-saved-account">
              It will be saved in your account, under My requests.
            </Notice>
          ) : (
            <Text color="inkSoft">It will be kept under My requests on this phone.</Text>
          )}
          <View style={{ gap: 2 }}>
            <Text size="sm" color="inkSoft">
              Only the business you choose gets your name, number and address.
            </Text>
            <View style={{ marginLeft: -12 }}>
              <PrivacyButton />
            </View>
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

// Listings to book instead of describing the job.
function ListingChoices({
  list,
  open: startOpen,
  onPick,
}: {
  list: Listing[];
  open: boolean;
  onPick: (listing: Listing) => void;
}) {
  const [open, setOpen] = useState(startOpen);
  if (!list.length) return null;
  return (
    <View style={{ gap: 10 }}>
      <Button
        variant="ghost"
        size="sm"
        icon={open ? ChevronUp : ChevronDown}
        iconPosition="end"
        onPress={() => setOpen((o) => !o)}
        accessibilityHint={open ? "Hides the listed services" : "Shows services with a listed price"}
        style={{ marginLeft: -12 }}
        testID="wizard-listings-toggle"
      >
        Or book a listed service
      </Button>
      {open
        ? list.map((l) => {
            return (
              <Card key={l.id} onPress={() => onPick(l)} chevron={false} padded accessibilityLabel={`${l.name}, ${listingPrice(l)}`} testID={`wizard-listing-${l.id}`}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 12, rowGap: 4 }}>
                  <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 160, gap: 2 }}>
                    <Text weight="bold">{l.name}</Text>
                    {l.duration ? <Text color="inkSoft">{l.duration}</Text> : null}
                  </View>
                  <Text size="lg" weight="bold" tabular>
                    {listingPrice(l)}
                  </Text>
                </View>
              </Card>
            );
          })
        : null}
    </View>
  );
}

// What a visit costs, when the listing being booked (or the business's
// first price) says.
function VisitPriceHint({
  service,
  hours,
  frequency,
  listing,
  business,
}: {
  service: Service;
  hours: number;
  frequency: VisitFrequency;
  listing?: Listing;
  business?: string;
}) {
  const perMonth = frequencyOptions.find((f) => f.value === frequency)?.perMonth ?? 0;
  const price = listing?.price ?? null;
  const perVisit = price === null || !listing ? null : listing.priceType === "hourly" ? price * hours : price;
  let text = `${business ?? `Your ${proNoun(service)}`} agrees the price with you.`;
  if (listing && perVisit !== null) {
    text =
      listing.priceType === "hourly"
        ? `${formatMoney(price ?? 0)} an hour, so about ${formatMoney(perVisit)} for ${hours} ${hours === 1 ? "hour" : "hours"}.`
        : listing.priceType === "from"
          ? `From ${formatMoney(perVisit)} per visit.`
          : `${formatMoney(perVisit)} per visit.`;
    if (perMonth > 0) text += ` That's roughly ${formatMoney(Math.round((perVisit * perMonth) / 10) * 10)} a month.`;
  }
  return <Notice tone="info">{`${text} You pay your pro directly after each visit.`}</Notice>;
}

// A step's heading, with the chosen service (and "Change") above it.
function StepTitle({ tag, subtitle, children }: { tag: ReactNode; subtitle?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      {tag}
      <Title subtitle={subtitle}>{children}</Title>
    </View>
  );
}

// "Step 2 of 3: Choose" over a bar of three parts.
function Progress({ step }: { step: number }) {
  const label = `Step ${step + 1} of ${steps.length}: ${steps[step]}`;
  return (
    <View style={{ gap: 8 }} accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 1, max: steps.length, now: step + 1 }}>
      <Text weight="bold" color="brand700">
        {label}
      </Text>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {steps.map((s, i) => (
          <View key={s} style={{ flex: 1, height: 6, borderRadius: radii.full, backgroundColor: i <= step ? colors.brand600 : colors.line }} />
        ))}
      </View>
    </View>
  );
}

// A heading inside the details step, with a line above it after the first.
function SectionHeading({ divider, children }: { divider?: boolean; children: ReactNode }) {
  return (
    <View style={divider ? { paddingTop: 20, borderTopWidth: 1, borderTopColor: colors.line } : undefined}>
      <Text size="lg" weight="bold" accessibilityRole="header">
        {children}
      </Text>
    </View>
  );
}
