import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseEnv } from "@/lib/supabase/env";

// Keeps a signed-in person's session fresh: Supabase access tokens expire
// after an hour, and pages can't write the renewed cookies themselves.
// Visitors who aren't signed in skip all of this.
export async function proxy(request: NextRequest) {
  const env = supabaseEnv();
  // An email link that fell back to the site's home page still carries its
  // code: finish signing in.
  const code = request.nextUrl.searchParams.get("code");
  if (env && code && request.nextUrl.pathname !== "/auth/callback") {
    const callback = new URL("/auth/callback", request.nextUrl.origin);
    callback.searchParams.set("code", code);
    return NextResponse.redirect(callback);
  }
  const signedIn = request.cookies.getAll().some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));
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
  await supabase.auth.getClaims();
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
