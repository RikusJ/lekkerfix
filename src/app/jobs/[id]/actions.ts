"use server";

import { refresh, updateTag } from "next/cache";
import { getAccount, isCustomer } from "@/lib/server/auth";
import { checkAppointment } from "@/lib/appointments";
import { CATALOG_TAG } from "@/lib/server/catalog";
import { checkComplaint, logComplaint } from "@/lib/server/complaints";
import {
  cancelJob,
  claimJobs,
  customerAnswerMove,
  customerCancelBooking,
  customerConfirmDone,
  customerMove,
  customerSendMessage,
  jobCustomerId,
  saveReview,
} from "@/lib/server/jobs";
import { TOO_MANY_MESSAGES, overLimit } from "@/lib/server/rate-limit";
import { chooseRequestBusiness, readMessage, readReview } from "@/lib/server/requests";

// The request's id is the customer's private link, so knowing it is what
// allows these, with or without an account. Each change only acts while the
// request is still open.

type Result = { error?: string; fields?: Record<string, string> };

async function run(action: () => Promise<boolean>, stale: string): Promise<Result> {
  try {
    const changed = await action();
    refresh();
    return changed ? {} : { error: stale };
  } catch (error) {
    console.error(error);
    return { error: "Something went wrong. Please try again." };
  }
}

export async function cancelRequestAction(jobId: string) {
  return run(() => cancelJob(jobId), "This request can no longer be cancelled.");
}

// Sends the request to another business the customer chose.
export async function chooseBusinessAction(jobId: string, slug: string, listingId?: string): Promise<Result> {
  try {
    const problem = await chooseRequestBusiness(jobId, slug, listingId);
    refresh();
    return problem ? { error: problem.error } : {};
  } catch (error) {
    console.error(error);
    return { error: "Something went wrong. Please try again." };
  }
}

export async function sendMessageAction(jobId: string, body: string): Promise<Result> {
  const message = readMessage(body);
  if (!message.ok) return { error: message.error, fields: { body: message.error } };
  if (await overLimit("message")) return { error: TOO_MANY_MESSAGES };
  return run(() => customerSendMessage(jobId, message.body), "There's no business to write to on this request any more.");
}

// The customer confirms the job the business marked completed is done.
export async function confirmDoneAction(jobId: string) {
  return run(() => customerConfirmDone(jobId), "This job can only be confirmed once the business has marked it completed.");
}

export async function reviewAction(jobId: string, rating: number, body: string): Promise<Result> {
  const review = readReview(rating, body);
  if (!review.ok) return { error: review.error, fields: { rating: review.error } };
  if (await overLimit("message")) return { error: TOO_MANY_MESSAGES };
  return run(async () => {
    const saved = await saveReview(jobId, review.rating, review.body);
    // The business's rating changes on its cards.
    if (saved) updateTag(CATALOG_TAG);
    return saved;
  }, "You can review the business once you have confirmed the job is done.");
}

export async function complaintAction(
  jobId: string,
  input: { reason: string; details: string; photos: string[] },
): Promise<Result> {
  const checked = checkComplaint(input);
  if ("fields" in checked) return { error: "Please check the highlighted fields.", fields: checked.fields };
  if (await overLimit("message")) return { error: TOO_MANY_MESSAGES };
  try {
    const result = await logComplaint(jobId, checked.complaint);
    refresh();
    if (result === "exists") return { error: "You've already logged a complaint for this request. Our team will be in touch." };
    return result === "logged" ? {} : { error: "There's no business to complain about on this request." };
  } catch (error) {
    console.error(error);
    return { error: "Something went wrong. Please try again." };
  }
}

// Saves the request to the signed-in customer's account, so it shows under
// My requests on any device.
export async function saveToMyAccountAction(jobId: string): Promise<Result> {
  const account = await getAccount();
  if (!account || !isCustomer(account)) return { error: "Log in with a customer account first." };
  try {
    if (!(await claimJobs(account.id, [jobId]))) {
      const owner = await jobCustomerId(jobId);
      if (!owner) return { error: "We can't find that request." };
      if (owner !== account.id) return { error: "This request is saved to another account." };
    }
    refresh();
    return {};
  } catch (error) {
    console.error(error);
    return { error: "Something went wrong. Please try again." };
  }
}

// --- A booked appointment ----------------------------------------------------------

export async function askNewTimeAction(jobId: string, day: string, time: string, note: string): Promise<Result> {
  const checked = checkAppointment(day, time);
  if (!("iso" in checked)) return { error: "Please check the highlighted fields.", fields: checked };
  return run(() => customerMove(jobId, checked.iso, note.trim().slice(0, 300)), "This appointment can't be moved any more.");
}

export async function answerNewTimeAction(jobId: string, accept: boolean, startsAt: string): Promise<Result> {
  return run(
    async () => (await customerAnswerMove(jobId, accept, startsAt)) !== null,
    "That new time has changed or gone. The page now shows the latest.",
  );
}

export async function cancelBookingAction(jobId: string, reason: string): Promise<Result> {
  const why = reason.trim().slice(0, 300);
  if (why.length < 3) return { error: "Say in a few words why you're cancelling.", fields: { reason: "Say in a few words why you're cancelling." } };
  return run(() => customerCancelBooking(jobId, why), "This job can't be cancelled any more.");
}
