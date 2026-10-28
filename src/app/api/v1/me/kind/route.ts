import type { MeResponse } from "@/lib/api/contract";
import { fail, json, readBody, signedInHandler } from "@/lib/server/api";
import { chooseAccountKind, getAccountFromToken, isAccountKind } from "@/lib/server/auth";
import { claimJobs } from "@/lib/server/jobs";

// A new login made with Google says whether it's a customer or a business,
// once. A customer's requests made on the phone can be saved at the same
// time (`claim`, like the customer sign-up).
export const POST = signedInHandler(async ({ account }, request) => {
  const body = await readBody(request);
  if (!isAccountKind(body.kind)) return fail(400, "Choose customer or business.", { kind: "Choose customer or business." });
  if (!(await chooseAccountKind(account, body.kind))) return fail(403, "This account's kind is already chosen.");
  if (body.kind === "customer" && Array.isArray(body.claim)) await claimJobs(account.id, body.claim.slice(0, 50));
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const fresh = await getAccountFromToken(token);
  return fresh ? json<MeResponse>({ account: fresh.account }) : fail(401, "Please log in again.");
});
