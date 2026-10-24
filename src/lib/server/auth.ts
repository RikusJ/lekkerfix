import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isAuthRetryableFetchError, type SupabaseClient } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSecretClient, createTokenClient, createUserClient } from "@/lib/supabase/server";
import type { Account, AccountKind, Role } from "@/lib/types";
import { OWN_BUSINESS_COLUMNS, toOwnBusiness, type OwnBusinessRow } from "./businesses";

const PROFILE_COLUMNS = "email, full_name, role, account_type, phone, address, location_label, lat, lng";

type ProfileRow = {
  email: string;
  full_name: string;
  role: Role;
  account_type: AccountKind;
  phone: string;
  address: string;
  location_label: string;
  lat: number | null;
  lng: number | null;
};

// A person's profile and business, read as them.
async function readAccount(supabase: SupabaseClient, id: string, claimedEmail: unknown) {
  const [profile, business] = await Promise.all([
    supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", id).maybeSingle(),
    supabase.from("businesses").select(OWN_BUSINESS_COLUMNS).eq("owner_id", id).maybeSingle(),
  ]);
  const row = profile.data as ProfileRow | null;
  const kind: AccountKind = row?.account_type === "customer" ? "customer" : "business";
  const account: Account = {
    id,
    email: row?.email || String(claimedEmail ?? ""),
    name: row?.full_name ?? "",
    role: row?.role === "admin" ? "admin" : "user",
    kind,
    business: business.data ? toOwnBusiness(business.data as OwnBusinessRow) : null,
    customer:
      row && kind === "customer"
        ? {
            phone: row.phone,
            address: row.address,
            location:
              row.lat !== null && row.lng !== null
                ? { label: row.location_label, lat: row.lat, lng: row.lng }
                : { label: row.location_label },
          }
        : null,
  };
  return { account, profile: row, error: profile.error ?? business.error };
}

// The signed-in person, their role, kind of account and business (or saved
// details, for a customer), read once per request. Reads the session cookie,
// so call it inside <Suspense>. The session read checks the token's expiry
// against the clock, so it waits for the request (connection()) instead of
// being prerendered; pages calling it need no connection() of their own.
export const getAccount = cache(async (): Promise<Account | null> => {
  await connection();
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
// services and quotes. A customer's requests stay, without an account; the
// database cancels the ones not booked yet (supabase/migrations, part 4).
// Admins can't: another admin removes their role first. Returns false for an
// admin.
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

// A customer account. Admins never count as one, whatever their kind.
export function isCustomer(account: Pick<Account, "role" | "kind"> | null | undefined) {
  return account?.kind === "customer" && account.role !== "admin";
}

// The account a new request is saved to: a signed-in customer's, or none.
export function customerIdOf(account: Account | null | undefined) {
  return account && isCustomer(account) ? account.id : null;
}

// For the customer pages (/my-requests, /account). Businesses and admins go
// to their own area instead.
export async function requireCustomer(next: string) {
  const account = await requireAccount(next);
  if (!isCustomer(account)) redirect(homeFor(account));
  return account;
}

// For the business area. Customers go to their requests instead of being
// offered "Set up your business".
export async function requireBusinessAccount(next: string) {
  const account = await requireAccount(next);
  if (isCustomer(account)) redirect(homeFor(account));
  return account;
}

// Where someone lands after signing in: admin, then customer, then business.
export function homeFor(account: Pick<Account, "role" | "kind">) {
  if (account.role === "admin") return "/admin";
  return account.kind === "customer" ? "/my-requests" : "/business";
}

// Only same-site paths, so a crafted link can't send someone elsewhere
// after they sign in. Browsers drop tabs and newlines from URLs, so
// "/\t/evil.example" would become "//evil.example": refuse control
// characters and backslashes anywhere, not just at the start.
export function safeNext(next: unknown, fallback: string) {
  return typeof next === "string" && /^\/(?![/\\])[^\x00-\x1f\x7f\\]*$/.test(next) ? next : fallback;
}
