import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./env";

function requireEnv() {
  const env = supabaseEnv();
  if (!env) {
    throw new Error(
      "Supabase isn't set up yet. Add NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY to .env.local (see README.md).",
    );
  }
  return env;
}

// Acts as the signed-in person, so row level security applies. Create a new
// one per request.
export async function createUserClient() {
  const { url, publishableKey } = requireEnv();
  const cookieStore = await cookies();
  return createServerClient(url, publishableKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) cookieStore.set(name, value, options);
        } catch {
          // Server Components can't set cookies. src/proxy.ts refreshes the
          // session before the page renders, so nothing is lost.
        }
      },
    },
  });
}

// Acts as the person whose access token the app sent (src/app/api/v1), so
// row level security applies as it does for the website's cookie session.
// The API never reads cookies. Create a new one per request.
export function createTokenClient(token: string) {
  const { url, publishableKey } = requireEnv();
  return createClient(url, publishableKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

// No one signed in, and nothing kept between requests: for signing up from
// the app. PKCE keeps the sign-in code out of the email link's address.
export function createPublicClient() {
  const { url, publishableKey } = requireEnv();
  return createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, flowType: "pkce" },
  });
}

// Full access with the secret key, bypassing row level security. Only use it
// after checking who is asking, and never send what it reads to the browser
// unfiltered.
export function createSecretClient() {
  const { url, secretKey } = requireEnv();
  return createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
