// What can go wrong with a business, for the complaint form on the website
// and in the app, and for admins. Complaints themselves live in Supabase
// (src/lib/server/complaints.ts).
import type { ComplaintReason } from "./types";

export const complaintReasons: { value: ComplaintReason; label: string }[] = [
  { value: "no_show", label: "They didn't arrive" },
  { value: "not_finished", label: "The job isn't finished, or it's still broken" },
  { value: "overcharged", label: "They charged more than we agreed" },
  { value: "poor_work", label: "The work was poor or caused damage" },
  { value: "rude_unsafe", label: "They were rude or unsafe" },
  { value: "other", label: "Something else" },
];

export function isComplaintReason(value: unknown): value is ComplaintReason {
  return complaintReasons.some((r) => r.value === value);
}

export function complaintReasonLabel(reason: ComplaintReason) {
  return complaintReasons.find((r) => r.value === reason)?.label ?? "Something else";
}

export const MAX_COMPLAINT_PHOTOS = 4;
