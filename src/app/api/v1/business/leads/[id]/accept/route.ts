import { CHECK_FIELDS, fail, readBody } from "@/lib/server/api";
import { readAcceptInput } from "@/lib/server/business-dashboard";
import { jsonFields } from "@/lib/server/form";
import { acceptLead } from "@/lib/server/jobs";
import { leadChange } from "../lead";

// Accepts the request with the day and time the business will come, which
// books it.
export const POST = leadChange(async ({ business }, lead, request) => {
  const { input, errors } = readAcceptInput(jsonFields(await readBody(request)));
  if (Object.keys(errors).length) return fail(400, CHECK_FIELDS, errors);
  return (await acceptLead(business, lead.id, input.startsAt, input.hours, input.message))
    ? null
    : fail(409, "This request is no longer waiting for you.");
});
