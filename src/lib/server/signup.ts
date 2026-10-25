import "server-only";
import type { AuthError, Session, SupabaseClient } from "@supabase/supabase-js";
import { createSecretClient } from "@/lib/supabase/server";
import type { AccountKind } from "@/lib/types";
import { readBusinessFields } from "./business-form";
import { insertBusiness } from "./businesses";
import { getCatalog } from "./catalog";
import { readCustomerName, readCustomerPhone } from "./customers";
import { EMAIL, text, type Fields } from "./form";
import { claimJobs } from "./jobs";
import { TOO_MANY_SIGNUPS, overLimit } from "./rate-limit";

export const MIN_PASSWORD = 8;

// Any login with this email, confirmed or not, of either kind. Logging in or
// resetting the password (which proves the email) is the way in; sign-up
// never writes to a login it didn't create.
const EXISTS = "There's already an account with this email. Log in, or use Forgot your password to set a new one.";
// A login Supabase hands back that was made this long before our call to
// signUp started is not ours (allows for clock difference with Supabase).
const NOT_OURS_MS = 30_000;
const CHECK_FIELDS = "Please check the highlighted fields.";

// What to tell the person when sign-up fails, with the HTTP status the
// app's API answers with. For a 500 the message holds Supabase's own words:
// the website shows them, the API only logs them.
export type SignUpProblem = { error: string; fields?: Record<string, string>; status: 400 | 409 | 429 | 500 };

export type SignedUp = { email: string; userId: string; session: Session | null };

// The email and password from a sign-up form, with messages for the fields.
function readLogin(form: Fields, errors: Record<string, string>) {
  const email = text(form, "email", 200).toLowerCase();
  const typed = form.get("password");
  const password = typeof typed === "string" ? typed : "";
  if (!EMAIL.test(email)) errors.email = "Add the email address you'll log in with.";
  if (password.length < MIN_PASSWORD) errors.password = `Use at least ${MIN_PASSWORD} characters.`;
  return { email, password };
}

// Supabase's sign-up error in words for the person.
function signUpProblem(error: AuthError): SignUpProblem {
  if (error.code === "user_already_exists" || error.code === "email_exists") return { error: EXISTS, status: 409 };
  if (error.code === "weak_password") return { error: error.message, fields: { password: error.message }, status: 400 };
  if (error.status === 429) return { error: "Too many sign-ups from here. Wait a minute and try again.", status: 429 };
  const status = error.status && error.status < 500 ? 400 : 500;
  return { error: `We couldn't create your account: ${error.message}`, status };
}

// Signs up with Supabase, but only for an email that has no login yet:
// signing up again before confirming gives back the existing login
// unchanged (Supabase only sends the link again), and nothing may be
// written to it on the strength of this call. Answers 409 for any login
// that already exists, confirmed or not, of either kind.
async function createLogin(
  supabase: SupabaseClient,
  { email, password, name, kind, emailRedirectTo }: { email: string; password: string; name: string; kind: AccountKind; emailRedirectTo: string },
) {
  // The account may not have a session until the email is confirmed, so
  // everything here uses the secret key. profiles.email follows
  // auth.users.email, which Supabase keeps in lower case, like `email`.
  const db = createSecretClient();
  const taken = await db.from("profiles").select("id").eq("email", email).limit(1);
  if (taken.error) return { error: `We couldn't create your account: ${taken.error.message}`, status: 500 } satisfies SignUpProblem;
  if (taken.data.length) return { error: EXISTS, status: 409 } satisfies SignUpProblem;

  const started = Date.now();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: name, account_type: kind }, emailRedirectTo },
  });
  if (error) return signUpProblem(error);
  // With email confirmation on, an email that's already registered comes
  // back as a user with no identities instead of an error.
  const user = data.user;
  if (!user || user.identities?.length === 0) return { error: EXISTS, status: 409 } satisfies SignUpProblem;
  // Two sign-ups with this email at once: the check above missed the other
  // one, and Supabase handed back its unconfirmed login. Leave it alone.
  if (new Date(user.created_at).getTime() < started - NOT_OURS_MS) return { error: EXISTS, status: 409 } satisfies SignUpProblem;

  const profile = await db.from("profiles").select("account_type").eq("id", user.id).maybeSingle();
  if (profile.error) return { error: `We couldn't create your account: ${profile.error.message}`, status: 500 } satisfies SignUpProblem;
  const existing = (profile.data as { account_type: AccountKind } | null)?.account_type ?? "business";
  // The other kind of account, made a moment ago by a sign-up racing this
  // one: leave it exactly as it is.
  if (existing !== kind) return { error: EXISTS, status: 409 } satisfies SignUpProblem;
  return { db, userId: user.id, session: data.session };
}

// Creates a login and its business together, for /signup/business and the
// app. The business waits for approval. `supabase` does the signing up: the
// website's cookie client, which saves the new session as cookies, or a
// plain one for the app, which gets the session back to keep itself.
export async function signUpWithBusiness(
  supabase: SupabaseClient,
  form: Fields,
  emailRedirectTo: string,
): Promise<SignedUp | SignUpProblem> {
  const catalog = await getCatalog();
  const { fields, errors } = readBusinessFields(form, catalog);
  const { email, password } = readLogin(form, errors);
  if (Object.keys(errors).length) return { error: CHECK_FIELDS, fields: errors, status: 400 };
  if (await overLimit("signup")) return { error: TOO_MANY_SIGNUPS, status: 429 };

  const login = await createLogin(supabase, { email, password, name: fields.contact_name, kind: "business", emailRedirectTo });
  if ("error" in login) return login;
  const { db, userId, session } = login;

  const created = await insertBusiness(db, userId, fields);
  // A business sign-up racing this one, for the same email, got there
  // first: its business stays, and this login is that one.
  if (created.error && "code" in created.error && created.error.code === "23505" && /owner/.test(created.error.message)) {
    return { error: EXISTS, status: 409 };
  }
  if (created.error) {
    // Leave no half-made account behind, so they can simply try again.
    await db.auth.admin.deleteUser(userId);
    if (session) await supabase.auth.signOut();
    return { error: `We couldn't save your business: ${created.error.message}`, status: 500 };
  }
  return { email, userId, session };
}

// Creates a customer's login, for /signup/customer and the app: name,
// mobile number, email and password. `claim` holds ids of requests the
// person has the links of (the one they just sent, or those made on their
// phone). They are saved to the new account only when signing up also
// signed them in (email confirmation off). Otherwise nothing is saved until
// a session exists: the app saves the phone's requests when they log in
// (D2), and the website keeps the ids in the browser that signed up (see
// pending-claim.ts). An unconfirmed login never owns a request, so a
// mistyped email or a deleted stray account can't take requests with it.
// Never more than MAX_CLAIM are read.
export async function signUpCustomer(
  supabase: SupabaseClient,
  form: Fields,
  emailRedirectTo: string,
  claim: unknown[] = [],
): Promise<SignedUp | SignUpProblem> {
  const errors: Record<string, string> = {};
  const name = readCustomerName(form, errors);
  const phone = readCustomerPhone(form, errors);
  const { email, password } = readLogin(form, errors);
  if (Object.keys(errors).length) return { error: CHECK_FIELDS, fields: errors, status: 400 };
  if (await overLimit("signup")) return { error: TOO_MANY_SIGNUPS, status: 429 };

  const login = await createLogin(supabase, { email, password, name, kind: "customer", emailRedirectTo });
  if ("error" in login) return login;
  const { db, userId, session } = login;

  // The login is new and this call made it, so its details are ours to
  // save. Neither of these may fail the sign-up: the number can be added on
  // the account page, and requests saved later.
  const saved = await db.from("profiles").update({ full_name: name, phone }).eq("id", userId);
  if (saved.error) console.error(`Couldn't save the details of customer ${userId}: ${saved.error.message}`);
  if (session) {
    try {
      await claimJobs(userId, claim);
    } catch (error) {
      console.error(error);
    }
  }
  return { email, userId, session };
}
