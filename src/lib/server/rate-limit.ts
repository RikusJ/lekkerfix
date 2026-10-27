import "server-only";
import { headers } from "next/headers";
import { createSecretClient } from "@/lib/supabase/server";

// Limits for what anyone can do without logging in, from the website or
// the app: tries per caller in a window of time, counted in Supabase
// (public.take_rate_limit). Generous, since people on mobile data often
// share one address.
const LIMITS = {
  // Sending a request, per address.
  request: { max: 30, seconds: 60 * 60 },
  // Requests saved for one mobile number.
  phone: { max: 10, seconds: 24 * 60 * 60 },
  // Signing up, per address.
  signup: { max: 10, seconds: 60 * 60 },
  // Messages, reviews and complaints, per address.
  message: { max: 120, seconds: 60 * 60 },
};

export const TOO_MANY_REQUESTS = "You've sent a lot of requests in a short time. Please try again later.";
export const TOO_MANY_SIGNUPS = "Too many sign-ups from your connection. Please try again in an hour.";
export const TOO_MANY_MESSAGES = "You've sent a lot of messages in a short time. Please wait a while and try again.";

// The caller's address, as the host sets it (Vercel overwrites these
// headers, so callers can't fake them there).
async function caller() {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

// Counts one try, and says whether it is over the limit. For "phone", pass
// the number; the others use the caller's address. If the count can't be
// kept, the try is allowed: LekkerFix keeps working without it.
export async function overLimit(kind: keyof typeof LIMITS, phone?: string) {
  const { max, seconds } = LIMITS[kind];
  const who = kind === "phone" ? (phone ?? "").replace(/\D/g, "") : await caller();
  const { data, error } = await createSecretClient().rpc("take_rate_limit", {
    p_key: `${kind}:${who}`,
    p_limit: max,
    p_window_seconds: seconds,
  });
  if (error) {
    console.error(`Couldn't check the rate limit: ${error.message}`);
    return false;
  }
  return data === false;
}
