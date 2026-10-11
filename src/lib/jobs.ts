// Prototype job store. Jobs live in the browser's localStorage until the
// backend exists, so a request survives a page refresh.
import { getTrade, pros, type Pro, type TradeSlug } from "./data";

export type Urgency = "emergency" | "today" | "week" | "flexible";

export const urgencyOptions: { value: Urgency; label: string; detail: string }[] = [
  { value: "emergency", label: "Emergency", detail: "Someone out within 2 hours. Emergency rates apply." },
  { value: "today", label: "Today", detail: "Booked for later today." },
  { value: "week", label: "This week", detail: "Pick a day and time that suits you." },
  { value: "flexible", label: "I'm flexible", detail: "Often the best prices." },
];

export type Job = {
  id: string;
  createdAt: string;
  trade: TradeSlug;
  problem: string;
  fixedJobId?: string;
  description: string;
  photos: string[];
  urgency: Urgency;
  timeWindow: string;
  suburb: string;
  address: string;
  accessNotes: string;
  name: string;
  phone: string;
  preferredPro?: string;
  acceptedQuoteId?: string;
  paidAt?: string;
};

export type Quote = {
  id: string;
  pro: Pro;
  callout: number;
  labour: number;
  parts: number;
  total: number;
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

export function parseJob(snapshot: string | null, id: string): Job | undefined {
  if (!snapshot) return undefined;
  try {
    return (JSON.parse(snapshot) as Record<string, Job>)[id];
  } catch {
    return undefined;
  }
}

export function newJobId() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function fixedJobFor(job: Job) {
  return getTrade(job.trade)?.fixedJobs.find((j) => j.id === job.fixedJobId);
}

const arrivals: Record<Urgency, string[]> = {
  emergency: ["Within 45 minutes", "Within 1 hour", "Within 90 minutes"],
  today: ["Today, 14:00 to 16:00", "Today, 16:00 to 18:00", "Today, 18:00 to 20:00"],
  week: ["Tomorrow, 08:00 to 10:00", "Wednesday, 10:00 to 12:00", "Thursday, 13:00 to 15:00"],
  flexible: ["Thursday, 08:00 to 10:00", "Friday, 10:00 to 12:00", "Monday, 13:00 to 15:00"],
};

const messages = [
  "From the photos this looks straightforward. I'll bring the common parts so it should be a single visit.",
  "I've fixed a lot of these in the area. If it turns out bigger, I'll show you and requote before doing anything.",
  "Happy to help. Price includes labour for the first hour; parts are an estimate until I see it.",
];

// Quotes are generated from the job so the same job always shows the same
// quotes. In the real product pros write these in their app.
export function quotesFor(job: Job): Quote[] {
  const seed = Number(job.id) || 1;
  const candidates = pros
    .filter((p) => p.trade === job.trade)
    .filter((p) => job.urgency !== "emergency" || p.emergency)
    .sort((a, b) => ((a.distanceKm * seed) % 7) - ((b.distanceKm * seed) % 7))
    // A pro the customer picked from a profile page always quotes first.
    .sort((a, b) => Number(b.slug === job.preferredPro) - Number(a.slug === job.preferredPro))
    .slice(0, 3);

  return candidates.map((pro, i) => {
    const emergency = job.urgency === "emergency" ? 1.5 : 1;
    const callout = Math.round((pro.calloutFee * emergency) / 10) * 10;
    const labour = Math.round((pro.hourlyRate * (1 + ((seed + i) % 3) * 0.5)) / 10) * 10;
    const parts = [180, 320, 450][(seed + i) % 3];
    return {
      id: `${job.id}-${pro.slug}`,
      pro,
      callout,
      labour,
      parts,
      total: callout + labour + parts,
      arrival: arrivals[job.urgency][i % 3],
      message: messages[(seed + i) % messages.length],
      delayMs: 1200 + i * 1600,
    };
  });
}
