"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getCatalog } from "@/lib/server/catalog";
import { safeNext } from "@/lib/server/auth";
import { readBusinessFields } from "@/lib/server/business-form";
import { insertBusiness } from "@/lib/server/businesses";
import { EMAIL, text, typedValues, type FormState } from "@/lib/server/form";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSecretClient, createUserClient } from "@/lib/supabase/server";

const NOT_SET_UP = "Accounts aren't switched on yet: Supabase still needs to be connected (see README.md).";
const MIN_PASSWORD = 8;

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

export async function signUpBusiness(_: FormState, form: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return { error: NOT_SET_UP };
  const catalog = await getCatalog();
  const email = text(form, "email", 200).toLowerCase();
  form.set("email", email);
  const { fields, errors } = readBusinessFields(form, catalog);
  if (!EMAIL.test(email)) errors.email = "Add the email address you'll log in with.";
  if (password(form).length < MIN_PASSWORD) errors.password = `Use at least ${MIN_PASSWORD} characters.`;
  const values = typedValues(form);
  if (Object.keys(errors).length) return { error: "Please check the highlighted fields.", fields: errors, values };

  const supabase = await createUserClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password: password(form),
    options: {
      data: { full_name: fields.contact_name },
      emailRedirectTo: `${await origin()}/auth/callback?next=/business`,
    },
  });
  if (error) {
    if (error.code === "user_already_exists" || error.code === "email_exists") {
      return { error: "There's already an account with this email. Log in instead.", values };
    }
    if (error.code === "weak_password") return { error: error.message, fields: { password: error.message }, values };
    if (error.status === 429) return { error: "Too many sign-ups from here. Wait a minute and try again.", values };
    return { error: `We couldn't create your account: ${error.message}`, values };
  }
  // With email confirmation on, an email that's already registered comes
  // back as a user with no identities instead of an error.
  const user = data.user;
  if (!user || user.identities?.length === 0) {
    return { error: "There's already an account with this email. Log in instead.", values };
  }

  // The account may not have a session until the email is confirmed, so
  // the business is created with the secret key.
  const db = createSecretClient();
  const created = await insertBusiness(db, user.id, fields);
  if (created.error) {
    // Leave no half-made account behind, so they can simply try again.
    await db.auth.admin.deleteUser(user.id);
    if (data.session) await supabase.auth.signOut();
    return { error: `We couldn't save your business: ${created.error.message}`, values };
  }

  if (data.session) redirect("/business?welcome=1");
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
