// Prototype job store. Jobs live in the browser's localStorage until the
// backend exists, so a request survives a page refresh.
import { getPro, getService, prosForService, withDistance, type Pro, type Service } from "./data";
import { getPlace, placeAt } from "./places";
import type { BookingType, LocationValue } from "./types";

// Callout services use emergency/today/week/flexible; quote services use
// asap/week/month/flexible.
export type Urgency = "emergency" | "today" | "asap" | "week" | "month" | "flexible";

export type UrgencyOption = { value: Urgency; label: string; detail: string };

export const urgencyOptions: UrgencyOption[] = [
  { value: "emergency", label: "Emergency", detail: "Someone out within 2 hours. Emergency rates apply." },
  { value: "today", label: "Today", detail: "Booked for later today." },
  { value: "week", label: "This week", detail: "Pick a day and time that suits you." },
  { value: "flexible", label: "I'm flexible", detail: "Often the best prices." },
];

export const timeframeOptions: UrgencyOption[] = [
  { value: "asap", label: "As soon as possible", detail: "We ask pros who can start soonest." },
  { value: "week", label: "This week", detail: "Work done in the next 7 days." },
  { value: "month", label: "This month", detail: "Time to compare quotes properly." },
  { value: "flexible", label: "I'm flexible", detail: "Often the best prices." },
];

export const timeWindows = ["Morning (08:00 to 12:00)", "Afternoon (12:00 to 17:00)", "Evening (17:00 to 20:00)"];

export type VisitFrequency = "once" | "weekly" | "fortnightly" | "monthly";

export const frequencyOptions: { value: VisitFrequency; label: string; short: string; perMonth: number }[] = [
  { value: "once", label: "Just once", short: "Once-off", perMonth: 0 },
  { value: "weekly", label: "Every week", short: "Weekly", perMonth: 4.33 },
  { value: "fortnightly", label: "Every two weeks", short: "Every two weeks", perMonth: 2.17 },
  { value: "monthly", label: "Once a month", short: "Monthly", perMonth: 1 },
];

export type Visit = { frequency: VisitFrequency; date: string; hours: number };

export type Job = {
  id: string;
  createdAt: string;
  service: string; // service slug
  problem: string;
  fixedJobId?: string;
  description: string;
  photos: string[];
  urgency?: Urgency; // callout and quote services
  timeWindow?: string; // callout and quote services
  visit?: Visit; // visit services
  location: LocationValue;
  address: string;
  accessNotes: string;
  name: string;
  phone: string;
  preferredPro?: string;
  acceptedQuoteId?: string;
  acceptedPro?: string; // slug of the booked pro, kept so a booking survives catalog changes
  paidAt?: string;
};

export type QuoteKind = BookingType | "fixed";

export type PriceLine = { label: string; amount: number; max?: number };

export type Quote = {
  id: string;
  pro: Pro;
  km?: number; // from the job's location
  kind: QuoteKind;
  total: number; // estimated total; per visit for visits; low end of a range for quotes
  totalMax?: number; // high end of an estimate range
  payNow: number; // call-out fee, first visit, deposit or the fixed price
  perMonth?: number; // recurring visits: rough monthly cost
  lines: PriceLine[];
  arrival: string;
  message: string;
  delayMs: number;
};

const KEY = "fixora:jobs";

function readAll(): Record<string, Job> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function saveJob(job: Job) {
  const all = readAll();
  all[job.id] = job;
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // Storage full (large photos): keep the job without its photos.
    all[job.id] = { ...job, photos: [] };
    localStorage.setItem(KEY, JSON.stringify(all));
  }
  window.dispatchEvent(new Event(KEY));
}

// For useSyncExternalStore: re-read when this tab or another tab saves.
export function subscribeJobs(onChange: () => void) {
  window.addEventListener(KEY, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(KEY, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function jobsSnapshot() {
  return localStorage.getItem(KEY) ?? "{}";
}

type StoredJob = Partial<Job> & { trade?: string; suburb?: string };

// Jobs saved before services replaced trades had `trade` and `suburb`.
function upgrade(raw: StoredJob | undefined): Job | undefined {
  if (!raw?.id) return undefined;
  const { trade, suburb, ...rest } = raw;
  const service = rest.service ?? trade;
  if (!service) return undefined;
  const place = getPlace(suburb);
  const location: LocationValue =
    rest.location ?? (place ? { label: place.name, lat: place.lat, lng: place.lng } : { label: suburb ?? "" });
  return { ...rest, service, location } as Job;
}

export function parseJob(snapshot: string | null, id: string): Job | undefined {
  if (!snapshot) return undefined;
  try {
    return upgrade((JSON.parse(snapshot) as Record<string, StoredJob>)[id]);
  } catch {
    return undefined;
  }
}

export function newJobId() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function fixedJobFor(job: Pick<Job, "service" | "fixedJobId">) {
  return getService(job.service)?.fixedJobs.find((j) => j.id === job.fixedJobId);
}

export function bookingFor(job: Pick<Job, "service">): BookingType {
  return getService(job.service)?.booking ?? "callout";
}

export function jobTitle(job: Job) {
  return fixedJobFor(job)?.name ?? (job.problem || `${getService(job.service)?.name ?? "Home"} request`);
}

// "Plumber" -> "plumbers", "Handyman" -> "handymen", "TV installer" -> "TV installers".
export function proNoun(service: Pick<Service, "pro"> | undefined, plural = false) {
  const noun = service?.pro ?? "Pro";
  const lower = /^[A-Z][A-Z]/.test(noun) ? noun : noun.charAt(0).toLowerCase() + noun.slice(1);
  if (!plural) return lower;
  return lower.endsWith("man") ? `${lower.slice(0, -3)}men` : `${lower}s`;
}

// --- Visits ------------------------------------------------------------------

// How long a visit can be booked for. Most home help goes by the half or
// full day; the first option is the standard visit.
const visitHourChoices: Record<string, number[]> = {
  "domestic-workers": [4, 8],
  "nannies-carers": [4, 8],
  "pet-care": [1, 2],
  "odd-jobs": [2, 4],
  "deep-cleaning": [4, 6, 8],
  "carpet-upholstery": [2, 4],
  "window-cleaning": [2, 4],
  "pest-control": [2, 3],
  "garden-services": [4, 8],
  "pool-services": [1, 2],
  "tv-installation": [2, 3],
};

export function visitHourOptions(service: Pick<Service, "slug"> | undefined) {
  return (service && visitHourChoices[service.slug]) ?? [4, 8];
}

export function hoursText(hours: number) {
  const base = `${hours} ${hours === 1 ? "hour" : "hours"}`;
  if (hours === 4) return `${base} (half day)`;
  if (hours === 8) return `${base} (full day)`;
  return base;
}

// Reads a fixed job's duration ("4 hours", "Half a day", "5 to 6 hours").
export function hoursFromDuration(duration: string): number | undefined {
  const text = duration.toLowerCase();
  if (text.includes("half a day") || text.includes("half day")) return 4;
  if (text.includes("full day")) return 8;
  const m = text.match(/(\d+(?:\.\d+)?)(?:\s*to\s*(\d+(?:\.\d+)?))?\s*hours?/);
  if (!m) return undefined;
  return Math.ceil(Number(m[2] ?? m[1]));
}

// How many hours a price unit buys. "Per visit" prices are for the
// service's standard visit.
function unitHours(unit: string, service: Service) {
  const u = unit.toLowerCase();
  if (u.includes("full day")) return 8;
  if (u.includes("half day")) return 4;
  if (u.includes("hour")) return 1;
  return visitHourOptions(service)[0];
}

// A visit shorter than what the price is for costs a little more per hour
// (travel time is the same): half a day is 60% of a full day, not 50%.
export function visitPrice(price: number, unit: string, service: Service, hours: number) {
  const share = hours / unitHours(unit, service);
  return round10(price * (share < 1 ? share + (1 - share) * 0.2 : share));
}

export function frequencyLabel(frequency: VisitFrequency) {
  return frequencyOptions.find((f) => f.value === frequency)?.short ?? "Once-off";
}

// --- Dates -------------------------------------------------------------------

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function shortDate(d: Date) {
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

// "2026-10-16" -> "Thu 16 Oct"
export function formatDay(isoDate: string) {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  return shortDate(new Date(y, m - 1, d));
}

// A local "YYYY-MM-DD", for date inputs.
export function isoDay(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Today, tomorrow or a short date, counted from when the job was posted.
function dayFrom(createdAt: string, offset: number, capital = true) {
  if (offset === 0) return capital ? "Today" : "today";
  if (offset === 1) return capital ? "Tomorrow" : "tomorrow";
  const d = new Date(createdAt);
  if (Number.isNaN(d.getTime())) return `in ${offset} days`;
  d.setDate(d.getDate() + offset);
  return shortDate(d);
}

export function urgencyLabel(urgency: Urgency | undefined) {
  return [...urgencyOptions, ...timeframeOptions].find((u) => u.value === urgency)?.label;
}

// One line saying when the job happens, worded for its booking type.
export function whenText(job: Job) {
  const booking = bookingFor(job);
  if (booking === "visit" && job.visit) {
    const { frequency, date, hours } = job.visit;
    const day = date ? formatDay(date) : "date to agree";
    const start = frequency === "once" ? day : `from ${day}`;
    // A fixed job says how long it takes ("About 45 minutes").
    const fixed = fixedJobFor(job)?.duration.split(",")[0];
    const length = fixed ? fixed.charAt(0).toLowerCase() + fixed.slice(1) : `${hours} ${hours === 1 ? "hour" : "hours"}`;
    return `${frequencyLabel(frequency)}, ${start}, ${length}`;
  }
  const label = urgencyLabel(job.urgency) ?? "Flexible";
  if (job.urgency === "emergency" || !job.timeWindow) return label;
  const part = job.timeWindow.split(" (")[0].toLowerCase();
  return booking === "quote" && !job.fixedJobId ? `${label}, site visits in the ${part}` : `${label}, ${part}`;
}

// --- Quotes ------------------------------------------------------------------

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function round10(n: number) {
  return Math.round(n / 10) * 10;
}

function round50(n: number) {
  return Math.round(n / 50) * 50;
}

function hasPoint(location: LocationValue | undefined) {
  return location?.lat !== undefined && location.lng !== undefined
    ? { lat: location.lat, lng: location.lng }
    : undefined;
}

// What a pro charges for a service. Their own prices are for their main
// service; for the others, scale the usual price by how they price overall.
function rateFor(pro: Pro, service: Service) {
  if (pro.service === service.slug) return { price: pro.priceFrom, unit: pro.priceUnit, hourly: pro.hourlyRate };
  const main = getService(pro.service);
  const factor = main ? Math.min(1.3, Math.max(0.85, pro.priceFrom / main.priceFrom)) : 1;
  return { price: round10(service.priceFrom * factor), unit: service.priceUnit, hourly: undefined };
}

// The pro a paid job was booked with. Older jobs only kept the quote id,
// which is "<job id>-<pro slug>".
function bookedPro(job: Job) {
  if (job.acceptedPro) return job.acceptedPro;
  const prefix = `${job.id}-`;
  return job.acceptedQuoteId?.startsWith(prefix) ? job.acceptedQuoteId.slice(prefix.length) : undefined;
}

// Up to 3 pros for the job: emergency pros for emergencies, pros who cover
// the location first (then the nearest), and a pro the customer picked from
// a profile page first. Once booked, the booked pro always leads.
function candidatesFor(job: Job, seed: number) {
  let list = prosForService(job.service);
  if (job.urgency === "emergency") {
    const ready = list.filter((p) => p.emergency);
    if (ready.length) list = ready;
  }
  const booked = getPro(bookedPro(job));
  if (booked && !list.includes(booked)) list = [...list, booked];
  const ranked = withDistance(list, hasPoint(job.location));
  const covering = ranked
    .filter((x) => x.covers)
    .sort((a, b) => hash(`${seed}:${a.pro.slug}`) - hash(`${seed}:${b.pro.slug}`));
  const nearest = ranked.filter((x) => !x.covers).sort((a, b) => (a.km ?? 0) - (b.km ?? 0));
  const ordered = [...covering, ...nearest];
  for (const slug of [job.preferredPro, booked?.slug]) {
    const i = ordered.findIndex((x) => x.pro.slug === slug);
    if (i > 0) ordered.unshift(...ordered.splice(i, 1));
  }
  return ordered.slice(0, 3);
}

// What the callout estimate calls parts, per service.
const partsWord: Record<string, string> = {
  handyman: "materials",
  roofing: "materials",
  locksmith: "locks and keys",
  "glass-glazing": "glass and materials",
  aircon: "gas and parts",
  "gas-installation": "fittings",
};

// Quote services: how an estimate splits, and the labour share.
const quoteSplit: Record<string, [string, string, number]> = {
  painting: ["Labour and prep", "Paint and materials", 0.6],
  carpentry: ["Labour", "Timber and hardware", 0.55],
  "tiling-flooring": ["Labour", "Adhesive, grout and trims", 0.7],
  "tree-felling": ["Felling and cutting", "Removing the wood and branches", 0.7],
  paving: ["Labour", "Pavers, sand and cement", 0.5],
  "solar-backup": ["Installation", "Equipment and cabling", 0.3],
  removals: ["Truck and crew", "Packing materials and cover", 0.85],
  "rubbish-removal": ["Loading and transport", "Dump fees", 0.75],
  "building-renovations": ["Labour", "Building materials", 0.45],
  "damp-proofing": ["Labour", "Damp-proofing products", 0.6],
  "boreholes-water": ["Drilling and installation", "Pump, tank and fittings", 0.45],
};

// One line from each pro that fits the service.
const visitLines: Record<string, string> = {
  "domestic-workers":
    "I'm happy to use your cleaning products and machine. Tell me what matters most, like ironing or the kitchen, and I'll start there.",
  "deep-cleaning": "We bring all the products and equipment, including a steam cleaner for bathrooms and the oven.",
  "carpet-upholstery": "Carpets are usually dry in 4 to 6 hours. Please move small items and breakables before we arrive.",
  "window-cleaning": "We use purified water and long poles, so there are no ladders against your walls on most double-storeys.",
  "pest-control": "The treatment is safe for children and pets once dry, and a follow-up within 3 months is free if they come back.",
  "garden-services": "I bring my own mower, trimmer and blower, and take the cuttings away.",
  "pool-services": "I bring the test kit and chemicals for a normal-size pool, and I'll tell you if the pump or filter needs attention.",
  "tv-installation": "I bring the bracket and drill, and run the cables in trunking so the wall stays neat.",
  "nannies-carers": "I have a first aid certificate and references you can call. Happy to meet you and the family before the first day.",
  "pet-care": "I send photos after every visit, and I'll meet your pets with you first so they know me before I come alone.",
  "odd-jobs": "Send me your list and I'll bring what I need. If something needs a specialist, I'll tell you rather than guess.",
};

const quoteLines: Record<string, string> = {
  painting: "The estimate includes washing down, filling cracks and two coats of a good-quality paint.",
  carpentry: "I'll bring samples of the wood and finishes so you can choose before I order anything.",
  "tiling-flooring": "Price is for labour and fixing materials. I can help you choose tiles and get trade prices.",
  "tree-felling": "We're insured for work near houses and power lines, and we leave the site swept and clean.",
  paving: "Price includes levelling and compacting the base properly, so the paving doesn't sink later.",
  "solar-backup": "I'll check your usage on the visit and size the system so you're not paying for more than you need.",
  removals: "Price includes blankets and wrapping for furniture. Packing boxes are extra if you need them.",
  "rubbish-removal": "We load everything ourselves and take it to a licensed dump, so you get proof of disposal.",
  "building-renovations": "The estimate covers labour and standard materials. You get an itemised quote and a work programme after the site visit.",
  "damp-proofing": "I take moisture readings first, so we fix the cause of the damp and not just the stain. Treatments carry a written guarantee.",
  "boreholes-water": "Price depends on the ground and the pump size. I'll confirm both on site and handle registration with the City.",
};

function messageFor(job: Job, service: Service, kind: QuoteKind, i: number, seed: number) {
  const seen = job.photos.length ? "From the photos" : "From what you've described";
  const parts = partsWord[service.slug] ?? "parts";
  const point = hasPoint(job.location);
  const area = point ? placeAt(job.location.label, point).name : job.location.label.replace(/^Near /, "") || "your area";
  let options: string[];
  if (kind === "fixed") {
    options = [
      `I'm available and know ${area} well. Everything listed in the fixed price is included.`,
      "Happy to take this on. If anything extra comes up on the day, I'll ask you before doing it.",
    ];
  } else if (kind === "visit") {
    const noun = proNoun(service);
    options = [
      visitLines[service.slug] ?? `Happy to help. I've worked as a ${noun} in ${area} for years.`,
      job.visit && job.visit.frequency !== "once"
        ? "I can keep this as a regular slot, same day and time, so you always know when I'm coming."
        : "I'm free on the day you picked. If you need more or less time, we can adjust before I start.",
      `I work in ${area} often and my references are on my profile. Happy to meet before the first visit.`,
    ];
  } else if (kind === "quote") {
    options = [
      `${seen}, my estimate is in this range. I'll confirm the final price at a quick site visit before we start.`,
      quoteLines[service.slug] ?? "The estimate includes labour and materials. You'll get a written quote after the site visit.",
      "If anything changes once I've seen it, you get an updated quote to approve first. Nothing starts without your OK.",
    ];
  } else {
    options = [
      `${seen}, this looks straightforward. I'll bring the common ${parts} so it should be a single visit.`,
      "I've fixed a lot of these in the area. If it turns out bigger, I'll show you and requote before doing anything.",
      `Happy to help. The price includes labour for the first hour; ${parts} are an estimate until I see it.`,
    ];
  }
  return options[(seed + i) % options.length];
}

function calloutArrival(job: Job, i: number) {
  if (job.urgency === "emergency") return ["Within 45 minutes", "Within 1 hour", "Within 90 minutes"][i % 3];
  const part = (job.timeWindow ?? timeWindows[1]).toLowerCase();
  const slots = part.startsWith("morning")
    ? ["08:00 to 10:00", "10:00 to 12:00", "09:00 to 11:00"]
    : part.startsWith("evening")
      ? ["17:00 to 19:00", "18:00 to 20:00", "17:30 to 19:30"]
      : ["14:00 to 16:00", "12:00 to 14:00", "15:00 to 17:00"];
  const offsets = job.urgency === "today" ? [0, 0, 0] : job.urgency === "week" ? [1, 2, 3] : [3, 4, 6];
  return `${dayFrom(job.createdAt, offsets[i % 3])}, ${slots[i % 3]}`;
}

function visitArrival(job: Job, i: number, hours: number) {
  const starts = hours >= 6 ? [8, 7.5, 8.5] : hours <= 3 ? [9, 11, 14] : [8, 13, 9];
  const start = starts[i % 3];
  const time = (h: number) => `${String(Math.floor(h)).padStart(2, "0")}:${h % 1 ? "30" : "00"}`;
  const day = job.visit?.date ? formatDay(job.visit.date) : dayFrom(job.createdAt, 1);
  return `${day}, ${time(start)} to ${time(start + hours)}`;
}

function quoteArrival(job: Job, i: number, prefix: string) {
  const offsets =
    job.urgency === "asap" ? [1, 1, 2] : job.urgency === "week" ? [1, 2, 3] : job.urgency === "month" ? [3, 5, 7] : [4, 6, 8];
  const part = (job.timeWindow ?? "").toLowerCase();
  const times = part.startsWith("morning")
    ? ["09:00", "10:30", "08:30"]
    : part.startsWith("evening")
      ? ["17:00", "17:30", "18:00"]
      : ["14:00", "15:30", "13:00"];
  return `${prefix} ${dayFrom(job.createdAt, offsets[i % 3], false)} at ${times[i % 3]}`;
}

// Quotes are generated from the job so the same job always shows the same
// quotes. In the real product pros write these in their app.
export function quotesFor(job: Job): Quote[] {
  const service = getService(job.service);
  if (!service) return [];
  const seed = hash(job.id);
  const fixed = fixedJobFor(job);
  const booking = service.booking;
  const candidates = candidatesFor(job, seed).slice(0, fixed ? 1 : 3);
  const frequency = frequencyOptions.find((f) => f.value === job.visit?.frequency);
  const hours = job.visit?.hours ?? visitHourOptions(service)[0];
  // How big the job looks, shared by every pro quoting on it.
  const size = [1.5, 2, 2.6, 3.2][seed % 4];

  return candidates.map(({ pro, km }, i) => {
    const kind: QuoteKind = fixed ? "fixed" : booking;
    const rate = rateFor(pro, service);
    const arrival =
      booking === "visit"
        ? visitArrival(job, i, hours)
        : booking === "quote"
          ? quoteArrival(job, i, fixed ? "Starts" : "Site visit")
          : calloutArrival(job, i);
    const base = {
      id: `${job.id}-${pro.slug}`,
      pro,
      km,
      kind,
      arrival,
      message: messageFor(job, service, kind, i, seed),
      delayMs: fixed ? 1500 : 1200 + i * 1600,
    };

    if (fixed) {
      return {
        ...base,
        total: fixed.price,
        payNow: fixed.price,
        perMonth: frequency?.perMonth ? round10(fixed.price * frequency.perMonth) : undefined,
        lines: [{ label: fixed.name, amount: fixed.price }],
      };
    }

    if (booking === "visit") {
      const perVisit = visitPrice(rate.price, rate.unit, service, hours);
      return {
        ...base,
        total: perVisit,
        payNow: perVisit,
        perMonth: frequency?.perMonth ? round10(perVisit * frequency.perMonth) : undefined,
        lines: [{ label: `One visit, ${hoursText(hours)}`, amount: perVisit }],
      };
    }

    if (booking === "quote") {
      const [labourLabel, materialsLabel, share] = quoteSplit[service.slug] ?? ["Labour", "Materials", 0.6];
      const estimate = rate.price * size * [1, 0.94, 1.08][i % 3];
      const low = round50(estimate * 0.9);
      const high = round50(estimate * 1.15);
      const labourLow = round50(low * share);
      const labourHigh = round50(high * share);
      return {
        ...base,
        total: low,
        totalMax: high,
        payNow: Math.max(200, round50(low * 0.2)),
        lines: [
          { label: labourLabel, amount: labourLow, max: labourHigh },
          { label: materialsLabel, amount: low - labourLow, max: high - labourHigh },
        ],
      };
    }

    const emergency = job.urgency === "emergency" ? 1.5 : 1;
    const callout = round10(rate.price * emergency);
    const labourHours = [1, 1.5, 2][(seed + i) % 3];
    const labour = round10((rate.hourly ?? rate.price * 1.3) * labourHours);
    const parts = round10(service.priceFrom * [0.45, 0.8, 1.1][(seed + i * 2) % 3]);
    const word = partsWord[service.slug] ?? "parts";
    return {
      ...base,
      total: callout + labour + parts,
      payNow: callout,
      lines: [
        { label: job.urgency === "emergency" ? "Emergency call-out fee (paid now)" : "Call-out fee (paid now)", amount: callout },
        { label: `Labour estimate (${labourHours} ${labourHours === 1 ? "hour" : "hours"})`, amount: labour },
        { label: `${word.charAt(0).toUpperCase()}${word.slice(1)} estimate`, amount: parts },
      ],
    };
  });
}
