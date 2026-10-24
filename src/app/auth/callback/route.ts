import { NextResponse, type NextRequest } from "next/server";
import { isCustomer, safeNext } from "@/lib/server/auth";
import { claimPendingRequests } from "@/lib/server/pending-claim";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createUserClient } from "@/lib/supabase/server";

// Links in Supabase's sign-up and password emails land here with a one-time
// code, which becomes a signed-in session. A customer who signed up in this
// browser with a request to save (/signup/customer?job=<id>) gets it saved
// now (src/lib/server/pending-claim.ts).
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"), "/dashboard");

  if (code && isSupabaseConfigured()) {
    const supabase = await createUserClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      await claimPendingRequests(data.user.id, async () => {
        const { data: profile } = await supabase.from("profiles").select("role, account_type").eq("id", data.user.id).maybeSingle();
        return isCustomer({ role: profile?.role === "admin" ? "admin" : "user", kind: profile?.account_type === "customer" ? "customer" : "business" });
      });
      return NextResponse.redirect(new URL(next, url.origin));
    }
  }
  // An expired link, or one opened in a different browser. Email links
  // still confirm the address, so logging in usually works.
  const login = new URL("/login", url.origin);
  login.searchParams.set("notice", next === "/account/password" ? "reset-expired" : "link");
  return NextResponse.redirect(login);
}
