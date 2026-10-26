import { CHECK_FIELDS, fail, readBody } from "@/lib/server/api";
import { readCancelReason } from "@/lib/server/appointment-form";
import { jsonFields } from "@/lib/server/form";
import { customerCancelBooking } from "@/lib/server/jobs";
import { jobChange } from "../customer-job";

// The customer cancels a booked appointment, saying why.
export const POST = jobChange("This appointment can't be cancelled any more.", async (id, request) => {
  const { reason, errors } = readCancelReason(jsonFields(await readBody(request)));
  if (Object.keys(errors).length) return fail(400, CHECK_FIELDS, errors);
  return customerCancelBooking(id, reason);
});
