import { CHECK_FIELDS, fail, readBody } from "@/lib/server/api";
import { checkComplaint, logComplaint } from "@/lib/server/complaints";
import { TOO_MANY_MESSAGES, overLimit } from "@/lib/server/rate-limit";
import { jobChange } from "../customer-job";

// A complaint about the business, for the LekkerFix team.
export const POST = jobChange("There's no business to complain about on this request.", async (id, request) => {
  const checked = checkComplaint(await readBody(request));
  if ("fields" in checked) return fail(400, CHECK_FIELDS, checked.fields);
  if (await overLimit("message")) return fail(429, TOO_MANY_MESSAGES);
  const result = await logComplaint(id, checked.complaint);
  if (result === "exists") return fail(409, "You've already logged a complaint for this request. Our team will be in touch.");
  return result === "logged";
});
