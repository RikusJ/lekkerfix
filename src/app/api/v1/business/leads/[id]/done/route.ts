import { fail } from "@/lib/server/api";
import { markDone } from "@/lib/server/jobs";
import { leadChange } from "../lead";

// The booked business marks the work as finished.
export const POST = leadChange(async ({ business }, lead) => {
  return (await markDone(business, lead.id)) ? null : fail(409, "This job can't be marked as done any more.");
});
