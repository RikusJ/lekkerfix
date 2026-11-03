import { CHECK_FIELDS, fail, readBody } from "@/lib/server/api";
import { readEstimateInput } from "@/lib/server/appointment-form";
import { jsonFields } from "@/lib/server/form";
import { updateEstimate } from "@/lib/server/jobs";
import { leadChange } from "../lead";

// Changes the estimate of a job the business accepted, before an
// appointment is agreed. The customer is told.
export const POST = leadChange(async ({ business }, lead, request) => {
  const { estimate, message, errors } = readEstimateInput(jsonFields(await readBody(request)));
  if (!estimate) return fail(400, CHECK_FIELDS, errors);
  return (await updateEstimate(business, lead.id, estimate, message))
    ? null
    : fail(409, "The estimate can only change while the job is accepted and no appointment is set.");
});
