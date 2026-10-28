import type { LeadsResponse } from "@/lib/api/contract";
import { businessHandler, json } from "@/lib/server/api";
import { leadsFor } from "@/lib/server/jobs";

// Requests for the business: new ones waiting for its answer, booked ones,
// booked and closed. All empty until the business is approved.
export const GET = businessHandler(async ({ business }) => json<LeadsResponse>(await leadsFor(business)));
