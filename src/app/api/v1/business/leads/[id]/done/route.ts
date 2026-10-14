import { fail } from "@/lib/server/api";
import { markDone } from "@/lib/server/jobs";
import { leadChange } from "../lead";

// The booked business marks the work as finished.
export const POST = leadChange(async ({ business }, lead) => {
  if (!lead.contact) return fail(403, "Only the business the customer booked can mark this as done.");
  return (await markDone(business, lead.id)) ? null : fail(409, "This job can't be marked as done any more.");
});
