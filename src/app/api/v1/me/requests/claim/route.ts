import type { ClaimRequestsResponse } from "@/lib/api/contract";
import { customerHandler, fail, json, readBody } from "@/lib/server/api";
import { MAX_CLAIM, claimJobs, customerRequests } from "@/lib/server/jobs";

// Saves requests the customer has the ids of (made on their phone, or
// opened from a link) to their account, then answers with the account's
// list. Requests already in an account are skipped without saying so.
export const POST = customerHandler(async ({ account, db }, request) => {
  const { ids } = await readBody(request);
  if (!Array.isArray(ids) || ids.length > MAX_CLAIM) {
    return fail(400, `Send a list of up to ${MAX_CLAIM} request ids.`);
  }
  const added = await claimJobs(account.id, ids);
  return json<ClaimRequestsResponse>({ requests: await customerRequests(db, account.id), added });
});
