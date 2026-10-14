import type { LeadResponse } from "@/lib/api/contract";
import { businessHandler, fail, json, pathId, type IdContext } from "@/lib/server/api";
import { leadFor } from "@/lib/server/jobs";
import { NOT_FOUND } from "./lead";

// One request, with its photos and the business's own quote. The customer's
// details are included once they book this business.
export const GET = businessHandler(async ({ business }, _request, context: IdContext) => {
  const lead = await leadFor(business, await pathId(context, NOT_FOUND));
  return lead ? json<LeadResponse>({ lead }) : fail(404, NOT_FOUND);
});
