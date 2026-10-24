import "server-only";
import { cookies } from "next/headers";
import { MAX_CLAIM, claimJobs, isUuid } from "./jobs";

// Requests a customer asked to save when they signed up on the website
// (/signup/customer?job=<id>) while their email still had to be confirmed.
// They wait in this browser, in an httpOnly cookie with the new login's id,
// and are saved once that login has a session here: the confirmation link
// (/auth/callback; with PKCE it only signs in the browser that signed up)
// or logging in. Nothing goes in the email, so a mistyped address never
// receives a request's private link. In another browser nothing is saved,
// and the request's page still offers "Save to my account".
//
// The cookie holds no secret: anyone holding a request's link can save it
// with "Save to my account", and only requests in no account are saved.
const COOKIE = "lf_claim";
const MAX_AGE = 7 * 24 * 60 * 60;

// Keeps the ids for the login `userId`, in the response to a server action.
export async function rememberPendingClaim(userId: string, ids: unknown[], secure: boolean) {
  const list = [...new Set(ids.filter(isUuid).map((id) => id.toLowerCase()))].slice(0, MAX_CLAIM);
  if (!list.length) return;
  (await cookies()).set(COOKIE, [userId, ...list].join("."), {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: MAX_AGE,
  });
}

// Once `userId` has a session in this browser: saves the waiting requests
// to it if it's the customer who signed up here, then forgets them. Another
// account logging in here leaves them for their owner. `isCustomer` is only
// asked when there is something to save. Never throws.
export async function claimPendingRequests(userId: string, isCustomer: () => boolean | Promise<boolean>) {
  try {
    const store = await cookies();
    const [owner, ...ids] = (store.get(COOKIE)?.value ?? "").split(".");
    if (!owner || owner !== userId) return;
    store.delete(COOKIE);
    if (await isCustomer()) await claimJobs(userId, ids);
  } catch (error) {
    console.error(error);
  }
}
