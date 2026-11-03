// Wording and options shared by the request form, the customer's request
// page and the business dashboard. Requests themselves live in Supabase
// (src/lib/server/jobs.ts).
import type { BookingType, Estimate, EstimatePart, JobStage, JobStatus, JobSummary, Service, Urgency, VisitFrequency } from "./types";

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

// A day chosen for a call-out or a quote, as the request's rough urgency.
// The day itself is kept too, as the request's preferred date.
export function urgencyForDay(booking: BookingType, day: string, today: string): Urgency {
  const ahead = daysBetween(today, day);
  if (booking === "quote") return ahead <= 7 ? "week" : ahead <= 31 ? "month" : "flexible";
  return ahead <= 0 ? "today" : ahead <= 7 ? "week" : "flexible";
}

// The customer's preferred day and time of day, "Thu 16 Oct, morning", or
// null when they didn't pick a day.
export function preferredText(job: Pick<JobSummary, "preferredDate" | "timeWindow" | "urgency">) {
  if (!job.preferredDate) return null;
  const part = job.urgency === "emergency" || !job.timeWindow ? "" : `, ${job.timeWindow.split(" (")[0].toLowerCase()}`;
  return `${formatDay(job.preferredDate)}${part}`;
}

export function urgencyLabel(urgency: Urgency | null | undefined) {
  return [...urgencyOptions, ...timeframeOptions].find((u) => u.value === urgency)?.label;
}

// One line saying when the job happens, worded for its booking type.
export function whenText(job: Pick<JobSummary, "visit" | "urgency" | "timeWindow" | "listing" | "preferredDate">, booking: BookingType) {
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
  // Requests from before preferred dates were kept only have the urgency.
  const preferred = preferredText(job);
  if (preferred) return preferred;
  const part = job.timeWindow.split(" (")[0].toLowerCase();
  return booking === "quote" && !job.listing ? `${label}, site visits in the ${part}` : `${label}, ${part}`;
}

// --- Stages ------------------------------------------------------------------

// Where a request is, from its status and whether an exact appointment has
// been agreed. Accepting is not an appointment: an accepted job only has an
// estimate until the business enters the time agreed with the customer.
export function jobStage(job: { status: JobStatus; appointment?: unknown; startsAt?: string | null }): JobStage {
  switch (job.status) {
    case "open":
      return "waiting";
    case "booked":
      return job.appointment || job.startsAt ? "appointment" : "accepted";
    case "done":
      return "completed";
    default:
      return "cancelled";
  }
}

export const stageLabels: Record<JobStage, string> = {
  waiting: "Waiting for business",
  accepted: "Accepted",
  appointment: "Appointment confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
};

// The admin's filter by status (an accepted job and a confirmed appointment
// are both "booked").
export const jobStatusLabels = {
  open: "Waiting for business",
  booked: "Accepted or appointment",
  done: "Completed",
  cancelled: "Cancelled",
} as const;

// --- Estimates ----------------------------------------------------------------

export const estimatePartOptions: { value: EstimatePart; label: string; hours: string }[] = [
  { value: "morning", label: "Morning", hours: "08:00 to 12:00" },
  { value: "afternoon", label: "Afternoon", hours: "12:00 to 17:00" },
  { value: "evening", label: "Evening", hours: "17:00 to 20:00" },
  { value: "any", label: "Any time", hours: "" },
];

export function isEstimatePart(value: unknown): value is EstimatePart {
  return estimatePartOptions.some((o) => o.value === value);
}

// The time of day a customer asked for ("Morning (08:00 to 12:00)") as an
// estimate's part, for filling in the accept form.
export function estimatePartFor(timeWindow: string): EstimatePart {
  const word = timeWindow.split(" (")[0].toLowerCase();
  return isEstimatePart(word) ? word : "any";
}

// "Thu 16 Oct, morning" or "Tue 14 to Thu 16 Oct, any time".
export function estimateText(estimate: Pick<Estimate, "start" | "end" | "part">) {
  const part = estimatePartOptions.find((o) => o.value === estimate.part)?.label.toLowerCase() ?? "any time";
  if (!estimate.end || estimate.end === estimate.start) return `${formatDay(estimate.start)}, ${part}`;
  const [weekday, day, month] = formatDay(estimate.start).split(" ");
  const first = estimate.start.slice(0, 7) === estimate.end.slice(0, 7) ? `${weekday} ${day}` : `${weekday} ${day} ${month}`;
  return `${first} to ${formatDay(estimate.end)}, ${part}`;
}

// Why a business hands an accepted job back, before an appointment is
// agreed. The customer sees the words (with the details for "other").
export const handBackReasons = [
  { value: "dates", label: "Unavailable on the requested dates" },
  { value: "area", label: "Outside my service area" },
  { value: "work", label: "Unable to complete the work" },
  { value: "other", label: "Other" },
] as const;

export type HandBackReason = (typeof handBackReasons)[number]["value"];

// The reason as the customer reads it, or what is missing.
export function handBackText(reason: unknown, details: unknown): { text: string } | { error: string } {
  const found = handBackReasons.find((r) => r.value === reason);
  const more = typeof details === "string" ? details.trim().slice(0, 250) : "";
  if (!found) return { error: "Choose why you can't do this job." };
  if (found.value === "other") {
    return more.length >= 3 ? { text: more } : { error: "Say in a few words why you can't do this job." };
  }
  return { text: more ? `${found.label}. ${more}` : found.label };
}
