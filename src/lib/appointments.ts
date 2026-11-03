// Appointment times, shared by the website, the server and the app. Times
// are stored as timestamps and shown in the launch city's time, worked out
// by hand like formatDateTime in jobs.ts, so the server, every browser and
// the phone print the same thing. South Africa is UTC+2 all year.

import { isEstimatePart } from "./jobs";
import type { EstimatePart } from "./types";

const OFFSET_MS = 2 * 60 * 60 * 1000;
const OFFSET = "+02:00";
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// How far ahead a time can be offered.
export const MAX_DAYS_AHEAD = 120;

const pad = (n: number) => String(n).padStart(2, "0");

// The launch city's clock at this moment, as UTC fields.
function local(iso: string | Date) {
  const date = new Date(iso);
  return new Date(date.getTime() + OFFSET_MS);
}

// "2026-11-06" in the launch city.
export function localDay(iso: string | Date) {
  const d = local(iso);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

// "09:00" in the launch city.
export function localTime(iso: string | Date) {
  const d = local(iso);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

// A day ("2026-11-06") and a time ("09:00") in the launch city, as a
// timestamp. Null when either isn't a real day or time.
export function appointmentIso(day: string, time: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const [h, m] = time.split(":").map(Number);
  if (h > 23 || m > 59) return null;
  const date = new Date(`${day}T${time}:00${OFFSET}`);
  if (Number.isNaN(date.getTime()) || localDay(date) !== day) return null;
  return date.toISOString();
}

// What's wrong with an offered day and time, or the timestamp.
export function checkAppointment(day: string, time: string, now = new Date()): { iso: string } | { day?: string; time?: string } {
  if (!day) return { day: "Choose the day you can come." };
  if (!time) return { time: "Choose the time you can start." };
  const iso = appointmentIso(day, time);
  if (!iso) return { day: "Choose a day from the list." };
  if (new Date(iso).getTime() < now.getTime()) return { time: "That time has passed. Choose a later one." };
  if (new Date(iso).getTime() > now.getTime() + MAX_DAYS_AHEAD * 24 * 60 * 60 * 1000) {
    return { day: `Choose a day in the next ${MAX_DAYS_AHEAD} days.` };
  }
  return { iso };
}

// What's wrong with an estimate (a first day, an optional last day and a
// time of day), or the estimate. Days are YYYY-MM-DD in the launch city.
export function checkEstimate(
  start: string,
  end: string,
  part: string,
  now = new Date(),
): { estimate: { start: string; end: string | null; part: EstimatePart } } | { start?: string; end?: string; part?: string } {
  const isDay = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day) && appointmentIso(day, "12:00") !== null;
  const today = localDay(now);
  const last = localDay(new Date(now.getTime() + MAX_DAYS_AHEAD * 24 * 60 * 60 * 1000));
  if (!start) return { start: "Choose the first day you could do it." };
  if (!isDay(start)) return { start: "Choose a day from the list." };
  if (start < today) return { start: "That day has passed. Choose today or a later day." };
  if (start > last) return { start: `Choose a day in the next ${MAX_DAYS_AHEAD} days.` };
  if (end && !isDay(end)) return { end: "Choose a day from the list." };
  if (end && end < start) return { end: "The last day can't be before the first day." };
  if (end && end > last) return { end: `Choose a day in the next ${MAX_DAYS_AHEAD} days.` };
  if (!isEstimatePart(part)) return { part: "Choose a rough time of day." };
  return { estimate: { start, end: end && end !== start ? end : null, part } };
}

function dayName(day: string, long = false) {
  const [y, m, d] = day.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const weekday = (long ? WEEKDAYS_LONG : WEEKDAYS)[date.getUTCDay()];
  return `${weekday} ${d} ${MONTHS[m - 1]}`;
}

// "Today", "Tomorrow" or "Thu 6 Nov".
export function dayLabel(day: string, now = new Date()) {
  const today = localDay(now);
  if (day === today) return "Today";
  if (day === localDay(new Date(now.getTime() + 24 * 60 * 60 * 1000))) return "Tomorrow";
  return dayName(day);
}

// "Thursday 6 Nov" for headings.
export function longDayLabel(day: string, now = new Date()) {
  const label = dayLabel(day, now);
  return label === "Today" || label === "Tomorrow" ? `${label}, ${dayName(day, true)}` : dayName(day, true);
}

function endTime(iso: string, hours: number) {
  return localTime(new Date(new Date(iso).getTime() + hours * 60 * 60 * 1000));
}

// "Thu 6 Nov at 09:00", or "Tomorrow at 09:00 to 11:00" with how long it takes.
export function appointmentText(iso: string, hours?: number | null, now = new Date()) {
  const time = hours ? `${localTime(iso)} to ${endTime(iso, hours)}` : localTime(iso);
  return `${dayLabel(localDay(iso), now)} at ${time}`;
}

// "09:00 to 11:00", or "09:00".
export function timeRange(iso: string, hours?: number | null) {
  return hours ? `${localTime(iso)} to ${endTime(iso, hours)}` : localTime(iso);
}

export function hoursLabel(hours: number) {
  if (hours === 0.5) return "Half an hour";
  return `About ${hours} ${hours === 1 ? "hour" : "hours"}`;
}

// Choices for the day: today and the next weeks, in the launch city.
export function dayOptions(now = new Date(), count = 28) {
  return Array.from({ length: count }, (_, i) => {
    const value = localDay(new Date(now.getTime() + i * 24 * 60 * 60 * 1000));
    return { value, label: dayLabel(value, now) };
  });
}

// Start times every half hour, 06:00 to 20:00.
export const timeOptions = Array.from({ length: 29 }, (_, i) => {
  const minutes = 6 * 60 + i * 30;
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
});

// How long a job takes, roughly.
export const hourOptions = [1, 2, 3, 4, 6, 8];

export function isHours(value: unknown): value is number {
  return typeof value === "number" && hourOptions.includes(value);
}

// --- Calendars and maps --------------------------------------------------------

type CalendarEvent = { uid: string; title: string; startsAt: string; hours: number | null; details: string; location: string };

function stamp(iso: string) {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function endIso(event: Pick<CalendarEvent, "startsAt" | "hours">) {
  return new Date(new Date(event.startsAt).getTime() + (event.hours ?? 1) * 60 * 60 * 1000).toISOString();
}

// A link that opens Google Calendar with the appointment filled in. Works on
// any phone or computer, with or without the app.
export function googleCalendarUrl(event: CalendarEvent) {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${stamp(event.startsAt)}/${stamp(endIso(event))}`,
    details: event.details,
    location: event.location,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function icsText(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");
}

// An .ics file, which Apple, Google and Outlook calendars all open.
export function icsFile(event: CalendarEvent) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//LekkerFix//Appointments//EN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${event.uid}@lekkerfix.com`,
    `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(event.startsAt)}`,
    `DTEND:${stamp(endIso(event))}`,
    `SUMMARY:${icsText(event.title)}`,
    `DESCRIPTION:${icsText(event.details)}`,
    `LOCATION:${icsText(event.location)}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT2H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsText(event.title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

// Directions to an address in Google Maps (the app or the website).
export function directionsUrl(address: string, at?: { lat?: number; lng?: number }) {
  const destination = at?.lat !== undefined && at?.lng !== undefined ? `${at.lat},${at.lng}` : address;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}

// Waze, which many drivers in South Africa use.
export function wazeUrl(address: string, at?: { lat?: number; lng?: number }) {
  return at?.lat !== undefined && at?.lng !== undefined
    ? `https://waze.com/ul?ll=${at.lat},${at.lng}&navigate=yes`
    : `https://waze.com/ul?q=${encodeURIComponent(address)}&navigate=yes`;
}
