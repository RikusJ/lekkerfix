import "server-only";
import { checkAppointment } from "@/lib/appointments";
import { text, type Fields } from "./form";

// Form checks for appointment times, shared by the business dashboard, the
// customer's request page and the app's JSON (src/app/api/v1).

// The day ("2026-11-06") and start time ("09:00") as a timestamp. Adds
// what's wrong to `errors` and returns null when they don't work.
export function readAppointment(form: Fields, errors: Record<string, string>) {
  const result = checkAppointment(text(form, "date", 10), text(form, "time", 5));
  if ("iso" in result) return result.iso;
  Object.assign(errors, result);
  return null;
}

// A new time for a booked appointment, with a short note.
export function readMoveInput(form: Fields) {
  const errors: Record<string, string> = {};
  const startsAt = readAppointment(form, errors);
  return { startsAt, note: text(form, "note", 300), errors };
}

// Why a booked appointment is cancelled: the other side is told.
export function readCancelReason(form: Fields) {
  const reason = text(form, "reason", 300);
  const errors: Record<string, string> = {};
  if (reason.length < 3) errors.reason = "Say in a few words why you're cancelling.";
  return { reason, errors };
}

// The answer to a new time: accept it or not, and which time it's about.
export function readMoveAnswer(form: Fields) {
  const accept = form.get("accept");
  return { accept: accept === "true" || accept === "1" || accept === "on", startsAt: text(form, "startsAt", 40) || undefined };
}
