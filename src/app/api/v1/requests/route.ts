import type { CreatedRequest, RequestInput } from "@/lib/api/contract";
import { fail, handler, json, optionalAccount, readBody } from "@/lib/server/api";
import { customerIdOf } from "@/lib/server/auth";
import { createRequest } from "@/lib/server/requests";

// A customer asks for help, like the /request form. No account needed: the
// new request's id is its private link. With a signed-in customer's token,
// it is also saved to their account.
export const POST = handler(async (request) => {
  const body = await readBody(request);
  const me = await optionalAccount(request);
  const result = await createRequest(body as RequestInput, customerIdOf(me?.account));
  if ("error" in result) return fail(result.status, result.error);
  return json<CreatedRequest>({ id: result.id }, 201);
});
