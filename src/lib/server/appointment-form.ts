import "server-only";
import { checkAppointment, checkEstimate, isHours } from "@/lib/appointments";
import { handBackText } from "@/lib/jobs";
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

// An estimate from the accept or change-estimate form, or the app's
// EstimateInput: a first day, an optional last day, a rough time of day,
// and a message to the customer.
export function readEstimateInput(form: Fields) {
  const result = checkEstimate(text(form, "start", 10), text(form, "end", 10), text(form, "part", 20));
  return {
    estimate: "estimate" in result ? result.estimate : null,
    message: text(form, "message", 2000),
    errors: "estimate" in result ? {} : (result as Record<string, string>),
  };
}

// The appointment agreed with the customer: day, start time, roughly how
// long, and a message.
export function readAppointmentInput(form: Fields) {
  const errors: Record<string, string> = {};
  const startsAt = readAppointment(form, errors);
  const hours = Number(text(form, "hours", 4));
  return { startsAt, hours: isHours(hours) ? hours : null, message: text(form, "message", 2000), errors };
}

// Why the business hands an accepted job back: a reason from the list, and
// a few words (needed for "other").
export function readHandBack(form: Fields) {
  const reason = text(form, "reason", 20);
  const result = handBackText(reason, text(form, "details", 250));
  if ("text" in result) return { reason: result.text, errors: {} as Record<string, string> };
  // "Other" without words: the box for them is what needs fixing.
  return { reason: "", errors: { [reason === "other" ? "details" : "reason"]: result.error } as Record<string, string> };
}
