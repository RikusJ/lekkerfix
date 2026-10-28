import { NextResponse, type NextRequest } from "next/server";
import { isCustomer, safeNext } from "@/lib/server/auth";
import { claimPendingRequests } from "@/lib/server/pending-claim";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSecretClient, createUserClient } from "@/lib/supabase/server";

// Links in Supabase's sign-up and password emails, and "Continue with
// Google", land here with a one-time code, which becomes a signed-in
// session. A new Google login that came from a sign-up page (?kind=)
// becomes that kind of account; one that didn't is asked on /welcome (via
// /dashboard). A customer who signed up in this
// browser with a request to save (/signup/customer?job=<id>) gets it saved
// now (src/lib/server/pending-claim.ts).
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"), "/dashboard");

  if (code && isSupabaseConfigured()) {
    const supabase = await createUserClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) console.error(`Couldn't finish signing in: ${error.message}`);
    if (!error) {
      const kind = url.searchParams.get("kind");
      if (kind === "customer" || kind === "business") {
        // Only a login that hasn't chosen yet: a new one made with Google.
        const { error: kindError } = await createSecretClient()
          .from("profiles")
          .update({ account_type: kind, kind_chosen: true })
          .eq("id", data.user.id)
          .eq("kind_chosen", false);
        if (kindError) console.error(`Couldn't set the kind of account: ${kindError.message}`);
      }
      await claimPendingRequests(data.user.id, async () => {
        const { data: profile } = await supabase.from("profiles").select("role, account_type").eq("id", data.user.id).maybeSingle();
        return isCustomer({ role: profile?.role === "admin" ? "admin" : "user", kind: profile?.account_type === "customer" ? "customer" : "business" });
      });
      return NextResponse.redirect(new URL(next, url.origin));
    }
  }
  // Supabase or Google said no (?error_description=), for example a
  // sign-in that was cancelled or a database error making the login.
  const reason = url.searchParams.get("error_description");
  if (reason) console.error(`Sign-in came back with an error: ${reason}`);
  const login = new URL("/login", url.origin);
  if (url.searchParams.get("via") === "google") {
    login.searchParams.set("notice", "google-failed");
    if (reason) login.searchParams.set("reason", reason.slice(0, 200));
    return NextResponse.redirect(login);
  }
  // An expired link, or one opened in a different browser. Email links
  // still confirm the address, so logging in usually works.
  login.searchParams.set("notice", next === "/account/password" ? "reset-expired" : "link");
  return NextResponse.redirect(login);
}
