import { CHECK_FIELDS, fail, readBody } from "@/lib/server/api";
import { readMoveInput } from "@/lib/server/appointment-form";
import { jsonFields } from "@/lib/server/form";
import { customerMove } from "@/lib/server/jobs";
import { jobChange } from "../customer-job";

// The customer asks the booked business for a new time.
export const POST = jobChange("This appointment can't be moved any more.", async (id, request) => {
  const { startsAt, note, errors } = readMoveInput(jsonFields(await readBody(request)));
  if (!startsAt) return fail(400, CHECK_FIELDS, errors);
  return customerMove(id, startsAt, note);
});
