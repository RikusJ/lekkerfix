import "server-only";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { createSecretClient } from "@/lib/supabase/server";
import { readBusinessFields } from "./business-form";
import { insertBusiness } from "./businesses";
import { getCatalog } from "./catalog";
import { EMAIL, text, type Fields } from "./form";
import { TOO_MANY_SIGNUPS, overLimit } from "./rate-limit";

export const MIN_PASSWORD = 8;

const EXISTS = "There's already an account with this email. Log in instead.";

// What to tell the person when sign-up fails, with the HTTP status the
// app's API answers with. For a 500 the message holds Supabase's own words:
// the website shows them, the API only logs them.
export type SignUpProblem = { error: string; fields?: Record<string, string>; status: 400 | 409 | 429 | 500 };

// Creates a login and its business together, for /signup and the app. The
// business waits for approval. `supabase` does the signing up: the
// website's cookie client, which saves the new session as cookies, or a
// plain one for the app, which gets the session back to keep itself.
export async function signUpWithBusiness(
  supabase: SupabaseClient,
  form: Fields,
  emailRedirectTo: string,
): Promise<{ email: string; session: Session | null } | SignUpProblem> {
  const catalog = await getCatalog();
  const email = text(form, "email", 200).toLowerCase();
  const typed = form.get("password");
  const password = typeof typed === "string" ? typed : "";
  const { fields, errors } = readBusinessFields(form, catalog);
  if (!EMAIL.test(email)) errors.email = "Add the email address you'll log in with.";
  if (password.length < MIN_PASSWORD) errors.password = `Use at least ${MIN_PASSWORD} characters.`;
  if (Object.keys(errors).length) return { error: "Please check the highlighted fields.", fields: errors, status: 400 };
  if (await overLimit("signup")) return { error: TOO_MANY_SIGNUPS, status: 429 };

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fields.contact_name }, emailRedirectTo },
  });
  if (error) {
    if (error.code === "user_already_exists" || error.code === "email_exists") return { error: EXISTS, status: 409 };
    if (error.code === "weak_password") return { error: error.message, fields: { password: error.message }, status: 400 };
    if (error.status === 429) return { error: "Too many sign-ups from here. Wait a minute and try again.", status: 429 };
    const status = error.status && error.status < 500 ? 400 : 500;
    return { error: `We couldn't create your account: ${error.message}`, status };
  }
  // With email confirmation on, an email that's already registered comes
  // back as a user with no identities instead of an error.
  const user = data.user;
  if (!user || user.identities?.length === 0) return { error: EXISTS, status: 409 };

  // The account may not have a session until the email is confirmed, so
  // the business is created with the secret key.
  const db = createSecretClient();
  const created = await insertBusiness(db, user.id, fields);
  // Signing up again before confirming the email: Supabase sends the link
  // again, and the business from the first time is still there. Keep both.
  if (created.error && "code" in created.error && created.error.code === "23505" && /owner/.test(created.error.message)) {
    return { email, session: data.session };
  }
  if (created.error) {
    // Leave no half-made account behind, so they can simply try again.
    await db.auth.admin.deleteUser(user.id);
    if (data.session) await supabase.auth.signOut();
    return { error: `We couldn't save your business: ${created.error.message}`, status: 500 };
  }
  return { email, session: data.session };
}
