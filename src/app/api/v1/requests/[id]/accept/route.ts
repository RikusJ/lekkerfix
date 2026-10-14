import { fail, readBody } from "@/lib/server/api";
import { acceptQuote, isUuid } from "@/lib/server/jobs";
import { jobChange } from "../customer-job";

// Books a quote: the business gets the customer's details and the other
// quotes close.
export const POST = jobChange("That quote can't be accepted any more.", async (id, request) => {
  const { quoteId } = await readBody(request);
  if (!isUuid(quoteId)) return fail(400, "Choose a quote to accept.", { quoteId: "Choose a quote to accept." });
  return acceptQuote(id, quoteId);
});
