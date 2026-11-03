import { fail } from "@/lib/server/api";
import { markDone } from "@/lib/server/jobs";
import { leadChange } from "../lead";

// The business marks the work as completed (once there is an appointment).
// The customer then confirms it or reports a problem.
export const POST = leadChange(async ({ business }, lead) => {
  return (await markDone(business, lead.id))
    ? null
    : fail(409, "A job can be marked completed once its appointment is set, and only once.");
});
