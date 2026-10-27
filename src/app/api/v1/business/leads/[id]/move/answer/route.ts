import { fail, readBody } from "@/lib/server/api";
import { readMoveAnswer } from "@/lib/server/appointment-form";
import { jsonFields } from "@/lib/server/form";
import { businessAnswerMove } from "@/lib/server/jobs";
import { leadChange } from "../../lead";

// The booked business accepts or turns down the customer's new time, or
// takes back its own.
export const POST = leadChange(async ({ business }, lead, request) => {
  if (!lead.contact) return fail(403, "Only the business the customer booked can answer this.");
  const { accept, startsAt } = readMoveAnswer(jsonFields(await readBody(request)));
  return (await businessAnswerMove(business, lead.id, accept, startsAt))
    ? null
    : fail(409, "There's no new time waiting any more. Refresh to see the latest.");
});
