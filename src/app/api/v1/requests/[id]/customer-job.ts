import "server-only";
import type { NextRequest } from "next/server";
import type { CustomerJobResponse } from "@/lib/api/contract";
import { fail, handler, json, pathId, type IdContext } from "@/lib/server/api";
import { getCatalog } from "@/lib/server/catalog";
import { getCustomerJob } from "@/lib/server/jobs";

// A customer's request as they see it on /jobs/[id]. Knowing the id is what
// allows reading and changing it.

export const NOT_FOUND = "We can't find that request.";

export async function customerJob(id: string, withPhotos = true) {
  return getCustomerJob(id, await getCatalog(), withPhotos);
}

// A change the customer makes, answered with the request as it is now.
// `change` returns false when the request has moved on (409), or its own
// answer for input it can't use.
export function jobChange(stale: string, change: (id: string, request: NextRequest) => Promise<boolean | Response>) {
  return handler(async (request, context: IdContext) => {
    const id = await pathId(context, NOT_FOUND);
    if (!(await customerJob(id, false))) return fail(404, NOT_FOUND);
    const changed = await change(id, request);
    if (changed instanceof Response) return changed;
    if (!changed) return fail(409, stale);
    const job = await customerJob(id);
    return job ? json<CustomerJobResponse>(job) : fail(404, NOT_FOUND);
  });
}
