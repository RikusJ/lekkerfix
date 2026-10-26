import { CHECK_FIELDS, fail, readBody } from "@/lib/server/api";
import { readCancelReason } from "@/lib/server/appointment-form";
import { jsonFields } from "@/lib/server/form";
import { businessCancelBooking } from "@/lib/server/jobs";
import { leadChange } from "../lead";

// The booked business cancels the appointment, saying why.
export const POST = leadChange(async ({ business }, lead, request) => {
  if (!lead.contact) return fail(403, "Only the business the customer booked can cancel it.");
  const { reason, errors } = readCancelReason(jsonFields(await readBody(request)));
  if (Object.keys(errors).length) return fail(400, CHECK_FIELDS, errors);
  return (await businessCancelBooking(business, lead.id, reason)) ? null : fail(409, "This appointment can't be cancelled any more.");
});
