import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { isAuthRetryableFetchError, type SupabaseClient } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSecretClient, createTokenClient, createUserClient } from "@/lib/supabase/server";
import type { Account, Role } from "@/lib/types";
import { OWN_BUSINESS_COLUMNS, toOwnBusiness, type OwnBusinessRow } from "./businesses";

type ProfileRow = { email: string; full_name: string; role: Role };

// A person's profile and business, read as them.
async function readAccount(supabase: SupabaseClient, id: string, claimedEmail: unknown) {
  const [profile, business] = await Promise.all([
    supabase.from("profiles").select("email, full_name, role").eq("id", id).maybeSingle(),
    supabase.from("businesses").select(OWN_BUSINESS_COLUMNS).eq("owner_id", id).maybeSingle(),
  ]);
  const row = profile.data as ProfileRow | null;
  const account: Account = {
    id,
    email: row?.email || String(claimedEmail ?? ""),
    name: row?.full_name ?? "",
    role: row?.role === "admin" ? "admin" : "user",
    business: business.data ? toOwnBusiness(business.data as OwnBusinessRow) : null,
  };
  return { account, profile: row, error: profile.error ?? business.error };
}

// The signed-in person, their role and their business, read once per
// request. Reads the session cookie, so call it inside <Suspense>.
export const getAccount = cache(async (): Promise<Account | null> => {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createUserClient();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) return null;
  return (await readAccount(supabase, id, data.claims.email)).account;
});

// The person behind an access token sent by the app (src/app/api/v1), read
// as getAccount reads a cookie session, with a client that acts as them.
// Null when the token is missing, expired, signed out or not real. Asks
// Supabase Auth every time (getUser, not getClaims), so a token stops
// working as soon as its owner logs out or changes their password.
export async function getAccountFromToken(token: string) {
  if (!token || !isSupabaseConfigured()) return null;
  const db = createTokenClient(token);
  const { data, error } = await db.auth.getUser(token);
  // Supabase being unreachable isn't a reason to log the app out.
  if (error && (isAuthRetryableFetchError(error) || (error.status ?? 0) >= 500)) throw error;
  const user = data?.user;
  if (!user) return null;
  const { account, profile, error: readError } = await readAccount(db, user.id, user.email);
  if (readError) throw new Error(`Couldn't load the account: ${readError.message}`);
  // Every login has a profile. Without one, the account was deleted while
  // this token was still valid.
  return profile ? { account, db } : null;
}

export const ADMIN_NOT_DELETABLE = "Admin accounts can't be deleted here. Ask another admin to remove your admin role first.";

// Deletes a person's own login, and with it their profile, business,
// services and quotes. Admins can't: another admin removes their role first.
// Returns false for an admin.
export async function deleteOwnAccount(account: Account) {
  if (account.role === "admin") return false;
  const { error } = await createSecretClient().auth.admin.deleteUser(account.id);
  if (error) throw new Error(`Couldn't delete account ${account.id}: ${error.message}`);
  return true;
}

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
