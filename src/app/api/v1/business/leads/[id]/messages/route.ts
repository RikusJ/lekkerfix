import { fail, readBody } from "@/lib/server/api";
import { businessSendMessage } from "@/lib/server/jobs";
import { TOO_MANY_MESSAGES, overLimit } from "@/lib/server/rate-limit";
import { readMessage } from "@/lib/server/requests";
import { leadChange } from "../lead";

// The business writes to the customer.
export const POST = leadChange(async ({ business }, lead, request) => {
  const message = readMessage((await readBody(request)).body);
  if (!message.ok) return fail(400, message.error, { body: message.error });
  if (await overLimit("message")) return fail(429, TOO_MANY_MESSAGES);
  return (await businessSendMessage(business, lead.id, message.body)) ? null : fail(409, "This request is closed.");
});
