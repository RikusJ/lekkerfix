import { CHECK_FIELDS, fail, readBody } from "@/lib/server/api";
import { readAcceptInput } from "@/lib/server/business-dashboard";
import { jsonFields } from "@/lib/server/form";
import { acceptLead } from "@/lib/server/jobs";
import { leadChange } from "../lead";

// Accepts the request with an estimate of when the business can do it. Not
// an appointment: that comes once the two agree a time (../appointment).
export const POST = leadChange(async ({ business }, lead, request) => {
  const { estimate, appointment, message, errors } = readAcceptInput(jsonFields(await readBody(request)));
  if (!estimate || Object.keys(errors).length) return fail(400, CHECK_FIELDS, errors);
  const accepted = await acceptLead(business, lead.id, estimate, message, appointment);
  // The app doesn't sell plans (store rules): it only says what's wrong.
  if (accepted === "subscription") return fail(403, "Your LekkerFix plan isn't active, so you can't accept new requests.");
  return accepted ? null : fail(409, "This request is no longer waiting for you.");
});
