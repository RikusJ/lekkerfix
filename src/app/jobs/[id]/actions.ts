"use server";

import { refresh } from "next/cache";
import { acceptQuote, cancelJob, openToEveryone } from "@/lib/server/jobs";

// The request's id is the customer's private link, so knowing it is what
// allows these. Each one only acts while the request is still open.

type Result = { error?: string };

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
