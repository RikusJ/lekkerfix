import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createUserClient } from "@/lib/supabase/server";
import type { Account, Role } from "@/lib/types";
import { OWN_BUSINESS_COLUMNS, toOwnBusiness, type OwnBusinessRow } from "./businesses";

// The signed-in person, their role and their business, read once per
// request. Reads the session cookie, so call it inside <Suspense>.
export const getAccount = cache(async (): Promise<Account | null> => {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createUserClient();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) return null;

  const [profile, business] = await Promise.all([
    supabase.from("profiles").select("email, full_name, role").eq("id", id).maybeSingle(),
    supabase.from("businesses").select(OWN_BUSINESS_COLUMNS).eq("owner_id", id).maybeSingle(),
  ]);
  const row = profile.data as { email: string; full_name: string; role: Role } | null;
  return {
    id,
    email: row?.email || String(data.claims.email ?? ""),
    name: row?.full_name ?? "",
    role: row?.role === "admin" ? "admin" : "user",
    business: business.data ? toOwnBusiness(business.data as OwnBusinessRow) : null,
  };
});

export async function requireAccount(next: string) {
  const account = await getAccount();
  if (!account) redirect(`/login?next=${encodeURIComponent(next)}`);
  return account;
}

export async function requireAdmin(next = "/admin") {
  const account = await requireAccount(next);
  if (account.role !== "admin") redirect("/dashboard");
  return account;
}

// Where someone lands after signing in.
export function homeFor(account: Account) {
  return account.role === "admin" ? "/admin" : "/business";
}

// Only same-site paths, so a crafted link can't send someone elsewhere
// after they sign in.
export function safeNext(next: unknown, fallback: string) {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")
    ? next
    : fallback;
}
