// Wording and options shared by the request form, the customer's request
// page and the business dashboard. Requests themselves live in Supabase
// (src/lib/server/jobs.ts).
import type { BookingType, JobSummary, Service, Urgency, VisitFrequency } from "./types";

export type UrgencyOption = { value: Urgency; label: string; detail: string };

export const urgencyOptions: UrgencyOption[] = [
  { value: "emergency", label: "Emergency", detail: "Someone out as soon as possible. Emergency rates apply." },
  { value: "today", label: "Today", detail: "Booked for later today." },
  { value: "week", label: "This week", detail: "Pick a day and time that suits you." },
  { value: "flexible", label: "I'm flexible", detail: "Any day that suits the business." },
];

export const timeframeOptions: UrgencyOption[] = [
  { value: "asap", label: "As soon as possible", detail: "The business starts as soon as it can." },
  { value: "week", label: "This week", detail: "Work done in the next 7 days." },
  { value: "month", label: "This month", detail: "Any time in the next few weeks." },
  { value: "flexible", label: "I'm flexible", detail: "Any day that suits the business." },
];

export const timeWindows = ["Morning (08:00 to 12:00)", "Afternoon (12:00 to 17:00)", "Evening (17:00 to 20:00)"];

export const frequencyOptions: { value: VisitFrequency; label: string; short: string; perMonth: number }[] = [
  { value: "once", label: "Just once", short: "Once-off", perMonth: 0 },
  { value: "weekly", label: "Every week", short: "Weekly", perMonth: 4.33 },
  { value: "fortnightly", label: "Every two weeks", short: "Every two weeks", perMonth: 2.17 },
  { value: "monthly", label: "Once a month", short: "Monthly", perMonth: 1 },
];

export function isUrgency(value: unknown): value is Urgency {
  return [...urgencyOptions, ...timeframeOptions].some((u) => u.value === value);
}

export function isFrequency(value: unknown): value is VisitFrequency {
  return frequencyOptions.some((f) => f.value === value);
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

// Reads a listing's duration ("4 hours", "Half a day", "5 to 6 hours").
export function hoursFromDuration(duration: string): number | undefined {
  const text = duration.toLowerCase();
  if (text.includes("half a day") || text.includes("half day")) return 4;
  if (text.includes("full day")) return 8;
  const m = text.match(/(\d+(?:\.\d+)?)(?:\s*to\s*(\d+(?:\.\d+)?))?\s*hours?/);
  if (!m) return undefined;
  return Math.ceil(Number(m[2] ?? m[1]));
}

export function frequencyLabel(frequency: VisitFrequency) {
  return frequencyOptions.find((f) => f.value === frequency)?.short ?? "Once-off";
}

// --- Dates -------------------------------------------------------------------

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "2026-10-16" -> "Thu 16 Oct"
export function formatDay(isoDate: string) {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

// A local "YYYY-MM-DD", for date inputs.
export function isoDay(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// "12 Oct 2026, 14:05" in the launch city's time, the same on the server
// and in every browser. South Africa is UTC+2 all year (no daylight saving).
export function formatDateTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const local = new Date(date.getTime() + 2 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${local.getUTCDate()} ${MONTHS[local.getUTCMonth()]} ${local.getUTCFullYear()}, ${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}`;
}

// "12 Oct 2026"
export function formatDate(iso: string) {
  return formatDateTime(iso).split(",")[0];
}

// --- Booking a day -----------------------------------------------------------

// The days to choose from when booking: today and the next two weeks.
export function nextDays(from: Date, count = 15) {
  return Array.from({ length: count }, (_, i) => isoDay(new Date(from.getFullYear(), from.getMonth(), from.getDate() + i)));
}

// "Thu" and "16" for a day button.
export function dayParts(isoDate: string) {
  const [weekday, day, month] = formatDay(isoDate).split(" ");
  return { weekday, day, month };
}

function daysBetween(from: string, to: string) {
  const at = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((at(to) - at(from)) / 86_400_000);
}

// A day chosen for a call-out or a quote, as the request's urgency (only
// visits keep an exact date). The day itself goes in the details, so the
// business still sees it (preferredDayText).
export function urgencyForDay(booking: BookingType, day: string, today: string): Urgency {
  const ahead = daysBetween(today, day);
  if (booking === "quote") return ahead <= 7 ? "week" : ahead <= 31 ? "month" : "flexible";
  return ahead <= 0 ? "today" : ahead <= 7 ? "week" : "flexible";
}

export function preferredDayText(day: string, timeWindow: string) {
  return `Best day: ${formatDay(day)}${timeWindow ? `, ${timeWindow.split(" (")[0].toLowerCase()}` : ""}.`;
}

export function urgencyLabel(urgency: Urgency | null | undefined) {
  return [...urgencyOptions, ...timeframeOptions].find((u) => u.value === urgency)?.label;
}

// One line saying when the job happens, worded for its booking type.
export function whenText(job: Pick<JobSummary, "visit" | "urgency" | "timeWindow" | "listing">, booking: BookingType) {
  if (job.visit) {
    const { frequency, date, hours } = job.visit;
    const day = date ? formatDay(date) : "date to agree";
    const start = frequency === "once" ? day : `from ${day}`;
    // A listing says how long it takes ("About 45 minutes").
    const fixed = job.listing?.duration.split(",")[0];
    const length = fixed ? fixed.charAt(0).toLowerCase() + fixed.slice(1) : `${hours} ${hours === 1 ? "hour" : "hours"}`;
    return `${frequencyLabel(frequency)}, ${start}, ${length}`;
  }
  const label = urgencyLabel(job.urgency) ?? "Flexible";
  if (job.urgency === "emergency" || !job.timeWindow) return label;
  const part = job.timeWindow.split(" (")[0].toLowerCase();
  return booking === "quote" && !job.listing ? `${label}, site visits in the ${part}` : `${label}, ${part}`;
}

export const jobStatusLabels = {
  open: "Waiting for the business",
  booked: "Confirmed",
  done: "Done",
  cancelled: "Cancelled",
} as const;
