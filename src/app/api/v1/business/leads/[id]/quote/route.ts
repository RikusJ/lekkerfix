import { CHECK_FIELDS, fail, readBody } from "@/lib/server/api";
import { readQuoteInput } from "@/lib/server/business-dashboard";
import { jsonFields } from "@/lib/server/form";
import { saveQuote } from "@/lib/server/jobs";
import { leadChange } from "../lead";

// Sends a quote, or changes one the customer hasn't answered yet. A
// withdrawn quote is sent again.
export const POST = leadChange(async ({ business }, lead, request) => {
  const { input, errors } = readQuoteInput(jsonFields(await readBody(request)));
  if (Object.keys(errors).length) return fail(400, CHECK_FIELDS, errors);
  const error = await saveQuote(business, lead.id, input);
  return error ? fail(409, error) : null;
});
