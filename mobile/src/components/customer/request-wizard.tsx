// Booking a business, like the website's src/app/request/request-wizard.tsx
// and Fresha: the service, then the day and time, then a few details to
// confirm. The search before it (Find a pro) picks the business; without
// one, this screen sends you there.
//
// Continue is never greyed out: it checks the step when pressed, shows what's
// missing under the field and moves to the first problem. The header's back
// arrow (and Android's back button) steps back like the Back button, and
// leaving after getting further asks first. A signed-in customer's name,
// number and address are filled in from their account.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, View, type LayoutChangeEvent, type ScrollViewInstance, type TextInputInstance } from "react-native";
import * as Crypto from "expo-crypto";
import { router } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { ArrowLeft, Camera, Check, Images, Siren, UserRound, X } from "lucide-react-native";
import type { RequestInput } from "@shared/api/contract";
import { formatMoney } from "@shared/config";
import { businessOf, getBusiness, getListing, getService, offers, pricesFor } from "@shared/data";
import { normalize } from "@shared/fuzzy";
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
} from "@shared/jobs";
import { getPlace, locationFromText } from "@shared/places";
import { listingPrice } from "@shared/prices";
import type { Business, Catalog, Listing, LocationValue, Service, VisitFrequency } from "@shared/types";
import {
  Avatar,
  Button,
  Card,
  Chips,
  Choice,
  confirm,
  Field,
  FieldError,
  LocationField,
  Notice,
  RatingLine,
  Screen,
  ServiceIcon,
  Text,
  TextField,
  Title,
  useLargeText,
} from "@/components/ui";
import { PrivacyButton } from "@/components/privacy-link";
import { ApiError, api, errorMessage } from "@/lib/api";
import { isCustomer, useAuth } from "@/lib/auth";
import { useCatalog } from "@/lib/catalog";
import { addMyRequest, syncAccountRequests } from "@/lib/my-requests";
import { findHref, jobHref, readDay, readLocation, readWhen } from "@/lib/routes";
import { colors, radii, touchTarget } from "@/lib/theme";
import { addPhotos, MAX_PHOTOS } from "./photos";
import { loadContact, saveContact, type SavedContact } from "./saved-contact";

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
  email: string; // optional, for guests: news about the request by email
};

// The fields a message can be shown on, in the order they appear.
const fieldOrder = ["service", "day", "details", "photos", "location", "address", "name", "phone", "email"] as const;
type FieldName = (typeof fieldOrder)[number];
type Errors = Partial<Record<FieldName, string>>;

// Which field a change to the draft fixes.
const fieldOf: Partial<Record<keyof Draft, FieldName>> = {
  listingId: "service",
  custom: "service",
  emergency: "day",
  day: "day",
  problem: "details",
  description: "details",
  photos: "photos",
  location: "location",
  address: "address",
  name: "name",
  phone: "phone",
  email: "email",
};

// What the details box asks for, per service where it helps.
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
  callout: "For example: The kitchen tap drips all night.",
  visit: "For example: 3 bedrooms, 2 bathrooms, and some ironing.",
  quote: "For example: Paint 2 bedrooms, about 4 by 4 metres each.",
};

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

// The step and field for a message the API sent back (it checks the same
// things as this form, with the same words).
const serverMessages: [RegExp, number, FieldName?][] = [
  [/^Choose a service|no longer listed|doesn't offer|^Choose the/, SERVICE, "service"],
  [/^Choose when|^Pick a date|^Choose how soon|emergency call-outs/, TIME, "day"],
  [/^Tell us a little/, CONFIRM, "details"],
  [/photo/i, CONFIRM, "photos"],
  [/suburb or area/, CONFIRM, "location"],
  [/street address/, CONFIRM, "address"],
  [/^Add your name/, CONFIRM, "name"],
  [/mobile number/, CONFIRM, "phone"],
  [/email address/, CONFIRM, "email"],
];

const serverFields: Record<string, [number, FieldName?]> = {
  service: [SERVICE, "service"],
  pro: [SERVICE, "service"],
  listing: [SERVICE, "service"],
  urgency: [TIME, "day"],
  timeWindow: [TIME, "day"],
  visit: [TIME, "day"],
  problem: [CONFIRM, "details"],
  description: [CONFIRM, "details"],
  photos: [CONFIRM, "photos"],
  location: [CONFIRM, "location"],
  address: [CONFIRM, "address"],
  accessNotes: [CONFIRM],
  name: [CONFIRM, "name"],
  phone: [CONFIRM, "phone"],
  email: [CONFIRM, "email"],
};

function errorPlace(error: unknown): { step: number; field?: FieldName } | undefined {
  if (!(error instanceof ApiError)) return undefined;
  if (error.status === 413) return { step: CONFIRM, field: "photos" };
  if (error.status !== 400) return undefined;
  const key = Object.keys(error.fields).find((k) => k in serverFields);
  if (key) {
    const [step, field] = serverFields[key];
    return { step, field };
  }
  const match = serverMessages.find(([pattern]) => pattern.test(error.message));
  return match ? { step: match[1], field: match[2] } : undefined;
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

// The business being booked, and what the link already chose. Without a
// business, where to find one instead.
function initialState(params: URLSearchParams, catalog: Catalog) {
  const listed = getListing(catalog, params.get("listing"));
  const pro = (listed && businessOf(catalog, listed)) ?? getBusiness(catalog, params.get("pro"));
  // "trade" is the older name for "service", still in old links.
  const asked = getService(catalog, params.get("service") ?? params.get("trade"));
  const location = readLocation(params);
  const urgency = params.get("urgency");
  const when = readWhen(params) || (urgency === "emergency" ? "emergency" : urgency === "today" ? "today" : "");
  const q = params.get("q")?.trim() ?? "";
  if (!pro) return { redirect: findHref({ service: asked?.slug, q: q || undefined, location, when }, catalog) };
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
    description: q,
    photos: [],
    emergency: when === "emergency" && service?.booking === "callout" && Boolean(service.emergency) && pro.emergency,
    // The day picked on the results, or "Today" from the search, starts there.
    day: readDay(params) ?? (when === "today" ? isoDay(new Date()) : ""),
    timeWindow: timeWindows[0],
    frequency: "once",
    hours: (listed && hoursFromDuration(listed.duration)) || hourOptions[0],
    location: location ?? { label: "" },
    address: "",
    accessNotes: "",
    name: "",
    phone: "",
    email: "",
  };
  return { pro, draft, step: listed ? TIME : SERVICE };
}

export function RequestWizard({ params }: { params: URLSearchParams }) {
  const catalog = useCatalog();
  const [init] = useState(() => initialState(params, catalog));

  // No business chosen yet: find one first.
  const redirect = "redirect" in init ? init.redirect : undefined;
  useEffect(() => {
    if (redirect) router.replace(redirect);
  }, [redirect]);
  if (!("pro" in init) || !init.pro) {
    return (
      <Screen scroll={false}>
        <Text color="inkSoft" accessibilityLiveRegion="polite">
          Finding businesses for you...
        </Text>
      </Screen>
    );
  }
  return <Booking business={init.pro} init={init} />;
}

function Booking({ business, init }: { business: Business; init: { draft: Draft; step: number } }) {
  const catalog = useCatalog();
  const largeText = useLargeText();
  const { account } = useAuth();
  const customer = isCustomer(account) ? account : null;
  const scroller = useRef<ScrollViewInstance>(null);
  const [step, setStep] = useState(init.step);
  // The furthest step reached, so leaving after that asks first.
  const [furthest, setFurthest] = useState(init.step);
  const [draft, setDraft] = useState(init.draft);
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

  const offered = business.services.map((slug) => getService(catalog, slug)).filter((s): s is Service => Boolean(s));
  const service = getService(catalog, draft.service);
  const booking = service?.booking ?? "callout";
  const listing = getListing(catalog, draft.listingId);
  const canEmergency = booking === "callout" && Boolean(service?.emergency) && business.emergency;
  const emergency = draft.emergency && canEmergency;
  const first = business.contactName.split(" ")[0] || business.name;
  const label = draft.location.label.trim();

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
  usePreventRemove(step > init.step || furthest > init.step, ({ repeat }) => {
    if (leaving.current) {
      repeat();
      return;
    }
    if (step > init.step) {
      back();
      return;
    }
    void confirm({
      title: "Leave your booking?",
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
    const firstProblem = fieldOrder.find((f) => problems[f]);
    if (firstProblem) setFocusOn({ field: firstProblem });
  }

  // A listing, or "Something else" in a service, then on to the time.
  function chooseListing(l: Listing) {
    update({ service: l.service, listingId: l.id, custom: false, problem: "", hours: hoursFromDuration(l.duration) ?? visitHourOptions(getService(catalog, l.service))[0] });
    goTo(TIME);
  }
  function chooseCustom(s: Service) {
    const hourOptions = visitHourOptions(s);
    update({ service: s.slug, listingId: undefined, custom: true, hours: hourOptions.includes(draft.hours) ? draft.hours : hourOptions[0] });
    goTo(TIME);
  }

  // What's missing on a step, in the website's words.
  function problemsOn(atStep: number): Errors | null {
    const e: Errors = {};
    if (atStep === SERVICE && !listing && !draft.custom) e.service = "Choose a service, or Something else.";
    if (atStep === TIME && !emergency) {
      if (!draft.day) e.day = booking === "visit" ? "Choose the day you'd like them to come." : "Choose a day that suits you.";
      else if (draft.day < today) e.day = "Pick a day from today onwards.";
    }
    if (atStep === CONFIRM) {
      if (!listing && !draft.problem && draft.description.trim().length < 3) {
        e.details = draft.description.trim() ? "Tell us a little more, in a few words." : "Pick the closest, or tell us in a few words what you need.";
      }
      if (!label) e.location = "Add your suburb, for example Rondebosch.";
      if (!draft.address.trim()) e.address = `Add your street address. Only ${business.name} sees it.`;
      if (!draft.name.trim()) e.name = "Add your name.";
      const digits = draft.phone.replace(/\D/g, "").length;
      if (!digits) e.phone = `Add your mobile number, like 082 123 4567, so ${first} can call you.`;
      else if (digits < 9) e.phone = "Add the whole number, like 082 123 4567.";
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
    const hasCoords = draft.location.lat !== undefined && draft.location.lng !== undefined;
    const location = hasCoords ? draft.location : (locationFromText(label) ?? draft.location);
    const when =
      booking === "visit"
        ? { visit: { frequency: draft.frequency, date: draft.day, hours: draft.hours } }
        : emergency
          ? { urgency: "emergency" as const, timeWindow: "" }
          : { urgency: urgencyForDay(booking, draft.day, today), timeWindow: draft.timeWindow };
    // Only visits keep a date, so the day chosen goes in the details.
    const dayLine = booking !== "visit" && !emergency && draft.day ? preferredDayText(draft.day, draft.timeWindow) : "";
    return {
      service: draft.service,
      listing: listing?.id,
      pro: business.slug,
      problem: draft.problem,
      description: [draft.description.trim(), dayLine].filter(Boolean).join("\n\n"),
      photos: draft.photos,
      ...when,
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
    const stuck = [SERVICE, TIME].find((s) => problemsOn(s));
    if (stuck !== undefined) return goTo(stuck);
    const problems = problemsOn(CONFIRM);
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
      if (place && place.step !== CONFIRM) {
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

  const price = listing ? listingPrice(listing) : "Price agreed with you";
  const serviceName = listing?.name ?? (service ? `${service.name}: something else` : "");
  const often = frequencyOptions.find((f) => f.value === draft.frequency)?.label.toLowerCase();
  const whenLine = emergency
    ? "As soon as possible (emergency)"
    : draft.day
      ? booking === "visit"
        ? `${formatDay(draft.day)}${draft.frequency === "once" ? "" : `, then ${often}`}, ${listing?.duration || hoursText(draft.hours)}`
        : `${formatDay(draft.day)}, ${draft.timeWindow.split(" (")[0].toLowerCase()}`
      : "";

  const mainButton =
    step === CONFIRM ? (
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
        Confirm booking
      </Button>
    ) : step === SERVICE ? null : (
      <Button size="lg" onPress={next} fullWidth={largeText} style={largeText ? undefined : { flex: 1, paddingHorizontal: 16 }} testID="wizard-continue">
        Continue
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
  const footer =
    mainButton || backButton ? (
      largeText ? (
        <View style={{ gap: 8 }}>
          {mainButton}
          {backButton}
        </View>
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          {backButton}
          {mainButton}
        </View>
      )
    ) : undefined;

  return (
    <Screen scrollRef={scroller} footer={footer} gap={24} testID="wizard">
      <Progress step={step} />

      <BusinessLine business={business} detail={step > SERVICE && serviceName ? `${serviceName} · ${price}` : undefined} />

      {stepError ? <Notice tone="error">{stepError}</Notice> : null}

      {step === SERVICE ? (
        <>
          <Title>Choose a service</Title>
          <View onLayout={at("service")}>
            <FieldError error={errors.service} />
          </View>
          {offered.map((s) => {
            const own = pricesFor(catalog, business, s.slug);
            return (
              <View key={s.slug} style={{ gap: 8 }}>
                {offered.length > 1 ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <ServiceIcon icon={s.icon} size={20} color={colors.brand600} />
                    <Text size="lg" weight="bold" accessibilityRole="header">
                      {s.name}
                    </Text>
                  </View>
                ) : null}
                <Card padded={false}>
                  {own.map((l, i) => (
                    <ServiceRow
                      key={l.id}
                      first={i === 0}
                      title={l.name}
                      detail={l.duration}
                      price={listingPrice(l)}
                      selected={listing?.id === l.id}
                      onChoose={() => chooseListing(l)}
                      testID={`wizard-listing-${l.id}`}
                    />
                  ))}
                  <ServiceRow
                    first={!own.length}
                    title="Something else"
                    detail={`Describe what you need, and agree the price with ${first}.`}
                    selected={draft.custom && draft.service === s.slug}
                    onChoose={() => chooseCustom(s)}
                    testID={`wizard-custom-${s.slug}`}
                  />
                </Card>
              </View>
            );
          })}
        </>
      ) : null}

      {step === TIME && service ? (
        <>
          <Title>{booking === "visit" ? "When should they come?" : "Choose a time"}</Title>
          {canEmergency ? (
            <View testID="wizard-emergency">
              <Choice
                accessibilityRole="checkbox"
                selected={emergency}
                onPress={() => update({ emergency: !draft.emergency })}
                title="As soon as possible"
                detail="An emergency call-out. Emergency rates apply."
                icon={<Siren size={22} color={colors.danger} />}
              />
            </View>
          ) : null}

          {!emergency ? (
            <>
              {booking === "visit" ? (
                <Chips
                  label="How often?"
                  options={frequencyOptions.map((f) => ({ value: f.value, label: f.label }))}
                  value={draft.frequency}
                  onChange={(frequency) => frequency && update({ frequency })}
                  required
                />
              ) : null}
              <View onLayout={at("day")}>
                <Field label={booking === "visit" && draft.frequency !== "once" ? "First visit" : "Which day?"} hint="Swipe sideways for more days." error={errors.day}>
                  <DayStrip days={nextDays(new Date())} value={draft.day} onChange={(day) => update({ day })} />
                </Field>
              </View>
              {booking === "visit" ? (
                listing?.duration ? (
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
                )
              ) : (
                <Field label="What time of day?">
                  <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
                    {slots.map((slot) => (
                      <Choice
                        key={slot.value}
                        selected={draft.timeWindow === slot.value}
                        onPress={() => update({ timeWindow: slot.value })}
                        title={slot.label}
                        detail={slot.hours}
                      />
                    ))}
                  </View>
                </Field>
              )}
            </>
          ) : null}

          <Notice tone="sand">
            {`${
              emergency
                ? `${business.name} sees it marked as urgent and calls you back.`
                : `${business.name} confirms the exact time with you, usually within a few hours.`
            } ${
              booking === "visit" && listing?.price && listing.priceType === "hourly" ? `About ${formatMoney(listing.price * draft.hours)} a visit. ` : ""
            }You pay them directly once the work is done.`}
          </Notice>
        </>
      ) : null}

      {step === CONFIRM && service ? (
        <>
          <Title>Review and confirm</Title>
          <Card padded={false} testID="wizard-summary">
            <SummaryRow first label="Service" value={serviceName} extra={price} onChange={() => goTo(SERVICE)} />
            <SummaryRow label="When" value={whenLine} onChange={() => goTo(TIME)} />
          </Card>

          <SectionHeading>{listing ? "Anything they should know?" : booking === "callout" ? "What's wrong?" : "What do you need?"}</SectionHeading>
          {!listing ? (
            <Chips
              label="Common jobs"
              options={service.problems.map((p) => ({ value: p, label: p }))}
              value={draft.problem || null}
              onChange={(problem) => update({ problem: problem ?? "" })}
            />
          ) : null}
          <View onLayout={at("details")}>
            <TextField
              ref={inputRef("details")}
              label={listing || draft.problem ? "More details" : "Tell them in a few words"}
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

          <SectionHeading divider>Where and who</SectionHeading>
          {addressFromAccount || contactFromAccount ? (
            <Notice tone="info" icon={UserRound} testID="wizard-filled-account">
              Filled in from your account. Change anything for this booking.
            </Notice>
          ) : contactFromLast ? (
            <Notice tone="info" testID="wizard-filled-last">
              We filled in your name and number from your last request.
            </Notice>
          ) : null}
          <View onLayout={at("location")}>
            <LocationField
              label="Your suburb"
              placeholder="For example: Claremont"
              value={draft.location}
              onChange={changeLocation}
              error={errors.location}
              locateButton
              testID="wizard-where"
            />
          </View>
          <View onLayout={at("address")}>
            <TextField
              ref={inputRef("address")}
              label="Street address"
              hint={`Only ${business.name} sees it.`}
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
              hint={`So ${first} can call or WhatsApp you. Only they get it.`}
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

          <Text testID="wizard-reach">
            {`${business.name} confirms the time, or lets you know they can't and you choose someone else. Call, WhatsApp or message them in the app whenever you like. You pay them directly once the work is done.`}
          </Text>
          {customer ? (
            <Notice tone="leaf" testID="wizard-saved-account">
              It will be saved in your account, under My requests.
            </Notice>
          ) : (
            <Text color="inkSoft">It will be kept under My requests on this phone.</Text>
          )}
          <View style={{ gap: 2 }}>
            <Text size="sm" color="inkSoft">
              Only {business.name} gets your name, number and address.
            </Text>
            <View style={{ marginLeft: -12 }}>
              <PrivacyButton />
            </View>
          </View>
          {submitError ? (
            <Notice tone="error" title="Your booking wasn't sent">
              {submitError}
            </Notice>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

// The business being booked, at the top of every step.
function BusinessLine({ business, detail }: { business: Business; detail?: string }) {
  return (
    <Card padded testID="wizard-business">
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Avatar name={business.name} color={business.color} logo={business.logo} size={48} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text size="lg" weight="bold">
            {business.name}
          </Text>
          {detail ? (
            <Text color="inkSoft" tabular>
              {detail}
            </Text>
          ) : (
            <RatingLine rating={business.rating} />
          )}
        </View>
      </View>
    </Card>
  );
}

// One service on the business's menu, chosen with a tap.
function ServiceRow({
  first,
  title,
  detail,
  price,
  selected,
  onChoose,
  testID,
}: {
  first: boolean;
  title: string;
  detail?: string;
  price?: string;
  selected: boolean;
  onChoose: () => void;
  testID: string;
}) {
  return (
    <Pressable
      onPress={onChoose}
      accessibilityRole="button"
      accessibilityLabel={[title, detail, price].filter(Boolean).join(", ")}
      accessibilityState={{ selected }}
      testID={testID}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 16,
        minHeight: touchTarget + 16,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: colors.line,
        backgroundColor: selected ? colors.brand100 : pressed ? colors.brand50 : colors.white,
      })}
    >
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text size="lg" weight="bold">
          {title}
        </Text>
        {detail ? <Text color="inkSoft">{detail}</Text> : null}
        {price ? (
          <Text weight="bold" tabular>
            {price}
          </Text>
        ) : null}
      </View>
      <View
        style={{
          paddingHorizontal: 14,
          paddingVertical: 8,
          borderRadius: radii.full,
          borderWidth: 1.5,
          borderColor: selected ? colors.brand600 : colors.lineStrong,
          backgroundColor: selected ? colors.brand600 : colors.white,
        }}
      >
        <Text weight="bold" style={{ color: selected ? colors.white : colors.ink }}>
          {selected ? "Chosen" : "Book"}
        </Text>
      </View>
    </Pressable>
  );
}

// The next days as round buttons in a row to swipe, like Fresha's.
function DayStrip({ days, value, onChange }: { days: string[]; value: string; onChange: (day: string) => void }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="radiogroup"
      style={{ marginHorizontal: -16 }}
      contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 4, gap: 10 }}
    >
      {days.map((iso, i) => {
        const selected = iso === value;
        const { weekday, day, month } = dayParts(iso);
        return (
          <Pressable
            key={iso}
            onPress={() => onChange(iso)}
            accessibilityRole="radio"
            accessibilityLabel={`${i === 0 ? "Today, " : ""}${formatDay(iso)}`}
            accessibilityState={{ selected, checked: selected }}
            aria-checked={selected}
            testID={`wizard-day-${i}`}
            style={{ alignItems: "center", gap: 4, minWidth: 64 }}
          >
            {({ pressed }) => (
              <>
                <View
                  style={{
                    width: 60,
                    height: 60,
                    borderRadius: radii.full,
                    alignItems: "center",
                    justifyContent: "center",
                    borderWidth: selected ? 0 : 1.5,
                    borderColor: pressed ? colors.ink : colors.lineStrong,
                    backgroundColor: selected ? colors.brand600 : pressed ? colors.brand50 : colors.white,
                  }}
                >
                  <Text size="xl" weight="bold" tabular style={{ color: selected ? colors.white : colors.ink }}>
                    {day}
                  </Text>
                </View>
                <Text size="sm" weight={selected ? "bold" : "medium"} color={selected ? "ink" : "inkSoft"}>
                  {i === 0 ? "Today" : weekday}
                </Text>
                <Text size="xs" color="inkSoft">
                  {month}
                </Text>
              </>
            )}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// One line of the summary on the Confirm step, with Change.
function SummaryRow({ first, label, value, extra, onChange }: { first?: boolean; label: string; value: string; extra?: string; onChange: () => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderTopWidth: first ? 0 : 1, borderTopColor: colors.line }}>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text size="sm" color="inkSoft">
          {label}
        </Text>
        <Text weight="bold">{value}</Text>
        {extra ? (
          <Text color="inkSoft" tabular>
            {extra}
          </Text>
        ) : null}
      </View>
      <Button variant="ghost" size="sm" onPress={onChange} accessibilityLabel={`Change ${label.toLowerCase()}`} testID={`wizard-change-${label.toLowerCase()}`}>
        Change
      </Button>
    </View>
  );
}

// "Step 2 of 3: Time" over a bar of three parts.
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

// A heading inside the Confirm step, with a line above it after the first.
function SectionHeading({ divider, children }: { divider?: boolean; children: ReactNode }) {
  return (
    <View style={divider ? { paddingTop: 20, borderTopWidth: 1, borderTopColor: colors.line } : undefined}>
      <Text size="lg" weight="bold" accessibilityRole="header">
        {children}
      </Text>
    </View>
  );
}
