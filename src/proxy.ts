import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { supabaseEnv } from "@/lib/supabase/env";

// The Android app's API (src/app/api/v1) can be called from any web page
// too: it only ever acts on a bearer token the caller sends, never on
// cookies, so other sites gain nothing they couldn't do directly.
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Max-Age": "86400",
};

function api(request: NextRequest) {
  if (request.method === "OPTIONS") return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
  const response = NextResponse.next({ request });
  for (const [key, value] of Object.entries(CORS_HEADERS)) response.headers.set(key, value);
  return response;
}

// Keeps a signed-in person's session fresh: Supabase access tokens expire
// after an hour, and pages can't write the renewed cookies themselves.
// Visitors who aren't signed in skip all of this, and so does the API.
export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/v1/")) return api(request);
  const env = supabaseEnv();
  // An email link that fell back to the site's home page still carries its
  // code: finish signing in.
  const code = request.nextUrl.searchParams.get("code");
  if (env && code && request.nextUrl.pathname !== "/auth/callback") {
    const callback = new URL("/auth/callback", request.nextUrl.origin);
    callback.searchParams.set("code", code);
    return NextResponse.redirect(callback);
  }
  const sessionCookies = request.cookies
    .getAll()
    .filter((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"))
    .map((c) => c.name);
  const signedIn = sessionCookies.length > 0;
  if (!env || !signedIn) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const supabase = createServerClient(env.url, env.publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list, headers) {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
      },
    },
  });
  // Reading the claims refreshes an expired token through setAll above.
  const { data, error } = await supabase.auth.getClaims();
  // A session cookie that no longer signs anyone in (it ran out, was signed
  // out elsewhere, or belongs to another Supabase project) is deleted, so
  // the header stops showing My account and Log out. The sign-in code
  // verifier stays: it is only there while a sign-in is under way. Supabase
  // being unreachable isn't a reason to sign anyone out.
  const unreachable = error && (isAuthRetryableFetchError(error) || (error.status ?? 0) >= 500);
  if (!data?.claims?.sub && !unreachable) {
    for (const name of sessionCookies) if (!name.endsWith("-code-verifier")) response.cookies.delete(name);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
