"use server";

import { refresh, updateTag } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { site } from "@/lib/config";
import {
  ADMIN_NOT_DELETABLE,
  chooseAccountKind,
  deleteOwnAccount,
  getAccount,
  homeFor,
  isAccountKind,
  isCustomer,
  requireCustomer,
  safeNext,
} from "@/lib/server/auth";
import { CATALOG_TAG } from "@/lib/server/catalog";
import { readCustomerDetails, saveCustomerDetails } from "@/lib/server/customers";
import { EMAIL, text, typedValues, type FormState } from "@/lib/server/form";
import { claimPendingRequests, rememberPendingClaim } from "@/lib/server/pending-claim";
import { MIN_PASSWORD, signUpCustomer as createCustomerAccount, signUpWithBusiness } from "@/lib/server/signup";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createUserClient } from "@/lib/supabase/server";

const NOT_SET_UP = "Accounts aren't switched on yet: Supabase still needs to be connected (see README.md).";
const CHECK_FIELDS = "Please check the highlighted fields.";

// Where links in sign-up and password emails come back to.
async function requestOrigin() {
  const h = await headers();
  return h.get("origin") ?? (h.get("host") ? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}` : null);
}

async function origin() {
  return process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || (await requestOrigin()) || "http://localhost:3000";
}

function password(form: FormData) {
  const value = form.get("password");
  return typeof value === "string" ? value : "";
}

export async function logIn(_: FormState, form: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return { error: NOT_SET_UP };
  const email = text(form, "email", 200).toLowerCase();
  const values = { email };
  if (!EMAIL.test(email) || !password(form)) return { error: "Enter your email and password.", values };

  const supabase = await createUserClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password: password(form) });
  if (error) {
    if (error.code === "email_not_confirmed") {
      return { error: "Please confirm your email first. We sent you a link when you signed up.", values };
    }
    if (error.status === 429) return { error: "Too many tries. Wait a minute and try again.", values };
    return { error: "That email and password don't match.", values };
  }
  // One log in for everyone: admins land on /admin, customers on their
  // requests and businesses on their dashboard, unless a page sent them here.
  const { data: profile } = await supabase.from("profiles").select("role, account_type").eq("id", data.user.id).maybeSingle();
  const signedIn = {
    role: profile?.role === "admin" ? "admin" : "user",
    kind: profile?.account_type === "customer" ? "customer" : "business",
  } as const;
  // A request they asked to save when they signed up in this browser.
  await claimPendingRequests(data.user.id, () => isCustomer(signedIn));
  const home = homeFor(signedIn);
  redirect(safeNext(form.get("next"), home));
}

// The same sign-up runs for the app's API, in src/lib/server/signup.ts.
export async function signUpBusiness(_: FormState, form: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return { error: NOT_SET_UP };
  const email = text(form, "email", 200).toLowerCase();
  form.set("email", email);
  const values = typedValues(form);

  const supabase = await createUserClient();
  const result = await signUpWithBusiness(supabase, form, `${await origin()}/auth/callback?next=/business`);
  if ("error" in result) return { error: result.error, fields: result.fields, values };

  if (result.session) redirect("/business?welcome=1");
  redirect(`/signup/check-email?email=${encodeURIComponent(email)}`);
}

// A customer account, from /signup/customer. The same sign-up runs for the
// app's API, in src/lib/server/signup.ts. A hidden "claim" field (from
// /signup/customer?job=<id>) saves that request to the new account: straight
// away when signing up signs them in, otherwise once the email is confirmed
// or they log in, in this browser (src/lib/server/pending-claim.ts).
export async function signUpCustomer(_: FormState, form: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return { error: NOT_SET_UP };
  const email = text(form, "email", 200).toLowerCase();
  form.set("email", email);
  const values = typedValues(form);

  const supabase = await createUserClient();
  const site = await origin();
  const claim = form.getAll("claim");
  const result = await createCustomerAccount(supabase, form, `${site}/auth/callback?next=/my-requests`, claim);
  if ("error" in result) return { error: result.error, fields: result.fields, values };
  if (!result.session) await rememberPendingClaim(result.userId, claim, site.startsWith("https://"));

  if (result.session) redirect("/my-requests?welcome=1");
  redirect(`/signup/check-email?email=${encodeURIComponent(email)}&kind=customer`);
}

// A customer's details, from /account. The app's API saves them with
// PATCH /api/v1/me.
export async function saveMyDetails(_: FormState, form: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return { error: NOT_SET_UP };
  const account = await requireCustomer("/account");
  const { fields, errors } = readCustomerDetails(form);
  const values = typedValues(form);
  if (Object.keys(errors).length) return { error: CHECK_FIELDS, fields: errors, values };

  try {
    if (!(await saveCustomerDetails(await createUserClient(), account.id, fields))) {
      return { error: "You've been logged out. Log in again to save your details.", values };
    }
  } catch (error) {
    console.error(error);
    return { error: "We couldn't save your details. Please try again.", values };
  }
  refresh();
  return { ok: "Your details are saved.", values };
}

export async function sendResetLink(_: FormState, form: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return { error: NOT_SET_UP };
  const email = text(form, "email", 200).toLowerCase();
  if (!EMAIL.test(email)) return { error: "Enter the email address you log in with.", values: { email } };
  const supabase = await createUserClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await origin()}/auth/callback?next=/account/password`,
  });
  if (error?.status === 429) return { error: "Too many emails sent. Wait a few minutes and try again.", values: { email } };
  // Same answer whether or not the account exists, so this can't be used to
  // find out who has one.
  return { ok: `If there's an account for ${email}, we've emailed it a link to choose a new password.` };
}

export async function setNewPassword(_: FormState, form: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return { error: NOT_SET_UP };
  const next = password(form);
  if (next.length < MIN_PASSWORD) return { error: `Use at least ${MIN_PASSWORD} characters.` };
  if (next !== form.get("confirm")) return { error: "The two passwords don't match." };
  const supabase = await createUserClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return { error: "Your link has expired. Ask for a new one from the log in page." };
  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) {
    return {
      error: error.code === "same_password" ? "That's your current password. Choose a new one." : `We couldn't change it: ${error.message}`,
    };
  }
  return { ok: "Your password is changed." };
}

export async function logOut() {
  if (isSupabaseConfigured()) {
    const supabase = await createUserClient();
    await supabase.auth.signOut();
  }
  redirect("/");
}

// Deletes the signed-in person's own account (see /account/delete), then
// signs them out and sends them home. A customer's requests stay, without
// the account; the database cancels the ones not booked yet.
export async function deleteMyAccount(_: FormState, form: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return { error: NOT_SET_UP };
  const account = await getAccount();
  if (!account) return { error: "You've been logged out. Log in again to delete your account." };
  if (text(form, "confirm", 20) !== "DELETE") return { error: "Type DELETE in capital letters to confirm." };
  try {
    if (!(await deleteOwnAccount(account))) return { error: ADMIN_NOT_DELETABLE };
  } catch (error) {
    console.error(error);
    return { error: `We couldn't delete your account. Please try again, or email ${site.supportEmail}.` };
  }
  updateTag(CATALOG_TAG);
  // The login is gone, so this only clears the session cookies.
  await (await createUserClient()).auth.signOut();
  redirect("/?notice=account-deleted");
}

// "Continue with Google": sends the browser to Google, which comes back to
// /auth/callback. `kind` (customer or business, from the sign-up pages)
// sets a new login's kind of account; without it, a new login is asked on
// /welcome. Google gives Supabase the name and email.
export async function signInWithGoogle(form: FormData) {
  if (!isSupabaseConfigured()) redirect("/login");
  const kind = text(form, "kind", 10);
  const back = new URLSearchParams({ next: safeNext(form.get("next"), "/dashboard") });
  if (isAccountKind(kind)) back.set("kind", kind);
  back.set("via", "google");
  const supabase = await createUserClient();
  // Google comes back to the address this browser is on, not
  // NEXT_PUBLIC_SITE_URL: the one-time code only works with a cookie set
  // here, so coming back to another address (localhost and 127.0.0.1, or
  // a Vercel address and the real domain) would fail.
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${(await requestOrigin()) ?? (await origin())}/auth/callback?${back}`, queryParams: { prompt: "select_account" } },
  });
  if (error) console.error(`Couldn't start Google sign-in: ${error.message}`);
  if (error || !data.url) redirect("/login?notice=google");
  redirect(data.url);
}

// A new Google login says, once, whether it's a customer or a business.
export async function chooseKind(form: FormData) {
  const account = await getAccount();
  if (!account) redirect("/login?next=/welcome");
  const kind = text(form, "kind", 10);
  if (!isAccountKind(kind)) redirect("/welcome");
  await chooseAccountKind(account, kind);
  refresh();
  redirect(kind === "customer" ? "/my-requests?welcome=1" : "/business");
}
