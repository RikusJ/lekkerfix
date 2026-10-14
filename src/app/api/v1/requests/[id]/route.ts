import type { CustomerJobResponse } from "@/lib/api/contract";
import { fail, handler, json, pathId, type IdContext } from "@/lib/server/api";
import { NOT_FOUND, customerJob } from "./customer-job";

// The customer's request with its quotes, like /jobs/[id].
export const GET = handler(async (_request, context: IdContext) => {
  const job = await customerJob(await pathId(context, NOT_FOUND));
  return job ? json<CustomerJobResponse>(job) : fail(404, NOT_FOUND);
});
