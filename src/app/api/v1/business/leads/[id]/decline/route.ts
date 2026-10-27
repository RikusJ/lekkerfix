import type { Ok } from "@/lib/api/contract";
import { businessHandler, fail, json, pathId, type IdContext } from "@/lib/server/api";
import { declineLead } from "@/lib/server/jobs";
import { NOT_FOUND } from "../lead";

// Turns down a request asked of this business directly. It goes to the
// other businesses nearby instead, and no longer shows to this one.
export const POST = businessHandler(async ({ business }, _request, context: IdContext) => {
  const id = await pathId(context, NOT_FOUND);
  return (await declineLead(business, id))
    ? json<Ok>({ ok: true })
    : fail(409, "Only a request a customer asked of you directly, and that is still open, can be turned down.");
});
