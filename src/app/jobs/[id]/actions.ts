"use server";

import { refresh } from "next/cache";
import { getAccount, isCustomer } from "@/lib/server/auth";
import { checkAppointment } from "@/lib/appointments";
import {
  acceptQuote,
  cancelJob,
  claimJobs,
  customerAnswerMove,
  customerCancelBooking,
  customerMove,
  jobCustomerId,
  openToEveryone,
} from "@/lib/server/jobs";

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

export async function acceptQuoteAction(jobId: string, quoteId: string) {
  return run(() => acceptQuote(jobId, quoteId), "That quote can't be accepted any more. The page now shows the latest.");
}

export async function cancelRequestAction(jobId: string) {
  return run(() => cancelJob(jobId), "This request can no longer be cancelled.");
}

export async function askEveryoneAction(jobId: string) {
  return run(() => openToEveryone(jobId), "This request is no longer open.");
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
  return run(() => customerCancelBooking(jobId, why), "This appointment can't be cancelled any more.");
}
