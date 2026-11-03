import { CHECK_FIELDS, fail, readBody } from "@/lib/server/api";
import { readAppointmentInput } from "@/lib/server/appointment-form";
import { jsonFields } from "@/lib/server/form";
import { setAppointment } from "@/lib/server/jobs";
import { leadChange } from "../lead";

// Enters the appointment the business agreed with the customer, by message
// or phone. It becomes a confirmed appointment.
export const POST = leadChange(async ({ business }, lead, request) => {
  const { startsAt, hours, message, errors } = readAppointmentInput(jsonFields(await readBody(request)));
  if (!startsAt || Object.keys(errors).length) return fail(400, CHECK_FIELDS, errors);
  return (await setAppointment(business, lead.id, startsAt, hours, message))
    ? null
    : fail(409, "An appointment can only be set once the job is accepted, and only once. To change it, ask for a new time.");
});
