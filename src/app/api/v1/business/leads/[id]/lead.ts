import "server-only";
import type { NextRequest } from "next/server";
import type { LeadResponse } from "@/lib/api/contract";
import { businessHandler, fail, json, pathId, type IdContext, type SignedIn } from "@/lib/server/api";
import { leadFor } from "@/lib/server/jobs";
import type { Lead, OwnBusiness } from "@/lib/types";

// One request as the business sees it. The helpers in src/lib/server/jobs.ts
// check the business is approved and may see it.

export const NOT_FOUND = "We can't find this request. It may no longer be open to you.";

// A change the business makes to a request it can see, answered with the
// request as it is now. `change` returns an error answer, or null once done.
export function leadChange(
  change: (me: SignedIn & { business: OwnBusiness }, lead: Lead, request: NextRequest) => Promise<Response | null>,
) {
  return businessHandler(async (me, request, context: IdContext) => {
    const id = await pathId(context, NOT_FOUND);
    const lead = await leadFor(me.business, id);
    if (!lead) return fail(404, NOT_FOUND);
    const answer = await change(me, lead, request);
    if (answer) return answer;
    const fresh = await leadFor(me.business, id);
    return fresh ? json<LeadResponse>({ lead: fresh }) : fail(404, NOT_FOUND);
  });
}
