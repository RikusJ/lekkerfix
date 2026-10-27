import { readBody } from "@/lib/server/api";
import { readMoveAnswer } from "@/lib/server/appointment-form";
import { jsonFields } from "@/lib/server/form";
import { customerAnswerMove } from "@/lib/server/jobs";
import { jobChange } from "../../customer-job";

// The customer accepts or turns down the business's new time, or takes
// back their own.
export const POST = jobChange("There's no new time waiting any more. Refresh to see the latest.", async (id, request) => {
  const { accept, startsAt } = readMoveAnswer(jsonFields(await readBody(request)));
  return (await customerAnswerMove(id, accept, startsAt)) !== null;
});
