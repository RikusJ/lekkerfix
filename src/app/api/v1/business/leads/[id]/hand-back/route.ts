import type { Ok } from "@/lib/api/contract";
import { CHECK_FIELDS, businessHandler, fail, json, pathId, readBody, type IdContext } from "@/lib/server/api";
import { readHandBack } from "@/lib/server/appointment-form";
import { jsonFields } from "@/lib/server/form";
import { handBack } from "@/lib/server/jobs";
import { NOT_FOUND } from "../lead";

// Hands back a job the business accepted but can no longer do, before an
// appointment is agreed. The customer is told why and chooses another
// business; it no longer shows here.
export const POST = businessHandler(async ({ business }, request, context: IdContext) => {
  const id = await pathId(context, NOT_FOUND);
  const { reason, errors } = readHandBack(jsonFields(await readBody(request)));
  if (!reason) return fail(400, CHECK_FIELDS, errors);
  return (await handBack(business, id, reason))
    ? json<Ok>({ ok: true })
    : fail(409, "Only an accepted job without an appointment can be handed back. To cancel an appointment, use Cancel.");
});
