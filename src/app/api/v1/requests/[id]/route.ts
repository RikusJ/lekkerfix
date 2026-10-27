import type { CustomerJobResponse } from "@/lib/api/contract";
import { fail, handler, json, pathId, type IdContext } from "@/lib/server/api";
import { NOT_FOUND, customerJob } from "./customer-job";

// The customer's request with its business and messages, like /jobs/[id]. ?photos=0 leaves
// out the photos, so checking for news doesn't download them every time.
export const GET = handler(async (request, context: IdContext) => {
  const job = await customerJob(await pathId(context, NOT_FOUND), request.nextUrl.searchParams.get("photos") !== "0");
  return job ? json<CustomerJobResponse>(job) : fail(404, NOT_FOUND);
});
