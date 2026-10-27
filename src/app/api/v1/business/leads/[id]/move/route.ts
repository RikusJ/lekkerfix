import { CHECK_FIELDS, fail, readBody } from "@/lib/server/api";
import { readMoveInput } from "@/lib/server/appointment-form";
import { jsonFields } from "@/lib/server/form";
import { businessMove } from "@/lib/server/jobs";
import { leadChange } from "../lead";

// The booked business asks the customer for a new time.
export const POST = leadChange(async ({ business }, lead, request) => {
  if (!lead.contact) return fail(403, "Only the business the customer booked can move the appointment.");
  const { startsAt, note, errors } = readMoveInput(jsonFields(await readBody(request)));
  if (!startsAt) return fail(400, CHECK_FIELDS, errors);
  return (await businessMove(business, lead.id, startsAt, note)) ? null : fail(409, "This appointment can't be moved any more.");
});
