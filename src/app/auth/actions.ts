"use server";

import { updateTag } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { site } from "@/lib/config";
import { ADMIN_NOT_DELETABLE, deleteOwnAccount, getAccount, safeNext } from "@/lib/server/auth";
import { CATALOG_TAG } from "@/lib/server/catalog";
import { EMAIL, text, typedValues, type FormState } from "@/lib/server/form";
import { MIN_PASSWORD, signUpWithBusiness } from "@/lib/server/signup";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createUserClient } from "@/lib/supabase/server";

const NOT_SET_UP = "Accounts aren't switched on yet: Supabase still needs to be connected (see README.md).";

// Where links in sign-up and password emails come back to.
async function origin() {
  const h = await headers();
  const fromRequest = h.get("origin") ?? (h.get("host") ? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}` : null);
  return process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || fromRequest || "http://localhost:3000";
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
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
  redirect(safeNext(form.get("next"), profile?.role === "admin" ? "/admin" : "/business"));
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
// signs them out and sends them home.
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
