import { fail, readBody } from "@/lib/server/api";
import { customerSendMessage } from "@/lib/server/jobs";
import { TOO_MANY_MESSAGES, overLimit } from "@/lib/server/rate-limit";
import { readMessage } from "@/lib/server/requests";
import { jobChange } from "../customer-job";

// The customer writes to the business the request is with.
export const POST = jobChange("There's no business to write to on this request any more.", async (id, request) => {
  const message = readMessage((await readBody(request)).body);
  if (!message.ok) return fail(400, message.error, { body: message.error });
  if (await overLimit("message")) return fail(429, TOO_MANY_MESSAGES);
  return customerSendMessage(id, message.body);
});
