import type { CreatedRequest, RequestInput } from "@/lib/api/contract";
import { fail, handler, json, readBody } from "@/lib/server/api";
import { createRequest } from "@/lib/server/requests";

// A customer asks for help, like the /request form. No account: the new
// request's id is its private link.
export const POST = handler(async (request) => {
  const body = await readBody(request);
  const result = await createRequest(body as RequestInput);
  if ("error" in result) return fail(result.status, result.error);
  return json<CreatedRequest>({ id: result.id }, 201);
});
