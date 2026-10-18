import type { SignupResult } from "@/lib/api/contract";
import { fail, handler, json, readBody } from "@/lib/server/api";
import { jsonFields } from "@/lib/server/form";
import { MAX_CLAIM } from "@/lib/server/jobs";
import { signUpCustomer } from "@/lib/server/signup";
import { createPublicClient } from "@/lib/supabase/server";

// Creates a customer account, like /signup/customer, and saves the
// requests made on the phone (`claim`) to it. The confirmation email's link
// opens the website.
export const POST = handler(async (request) => {
  const body = await readBody(request);
  const claim: unknown[] = Array.isArray(body.claim) ? body.claim : [];
  if (claim.length > MAX_CLAIM) return fail(400, `Send a list of up to ${MAX_CLAIM} request ids.`);
  const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || request.nextUrl.origin;
  const result = await signUpCustomer(
    createPublicClient(),
    jsonFields(body),
    `${site}/auth/callback?next=/my-requests`,
    claim,
  );
  if ("error" in result) {
    // Supabase's own words stay in the server log.
    if (result.status === 500) throw new Error(result.error);
    return fail(result.status, result.error, result.fields);
  }
  const { email, session } = result;
  return json<SignupResult>(
    {
      email,
      session: session ? { accessToken: session.access_token, refreshToken: session.refresh_token } : null,
    },
    201,
  );
});
