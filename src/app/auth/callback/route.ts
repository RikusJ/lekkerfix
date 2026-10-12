import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/server/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createUserClient } from "@/lib/supabase/server";

// Links in Supabase's sign-up and password emails land here with a one-time
// code, which becomes a signed-in session.
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"), "/dashboard");

  if (code && isSupabaseConfigured()) {
    const supabase = await createUserClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
  }
  // An expired link, or one opened in a different browser. Email links
  // still confirm the address, so logging in usually works.
  const login = new URL("/login", url.origin);
  login.searchParams.set("notice", next === "/account/password" ? "reset-expired" : "link");
  return NextResponse.redirect(login);
}
