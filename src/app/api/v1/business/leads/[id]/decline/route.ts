import type { Ok } from "@/lib/api/contract";
import { businessHandler, fail, json, pathId, readBody, type IdContext } from "@/lib/server/api";
import { jsonFields, text } from "@/lib/server/form";
import { declineLead } from "@/lib/server/jobs";
import { NOT_FOUND } from "../lead";

// Turns down a request sent to this business. The customer is told, with
// the reason, and chooses another business; it no longer shows here.
export const POST = businessHandler(async ({ business }, request, context: IdContext) => {
  const id = await pathId(context, NOT_FOUND);
  const reason = text(jsonFields(await readBody(request)), "reason", 300);
  return (await declineLead(business, id, reason))
    ? json<Ok>({ ok: true })
    : fail(409, "Only a request that is still waiting for your answer can be turned down.");
});
