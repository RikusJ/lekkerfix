// Settings from mobile/.env (see .env.example). Expo copies EXPO_PUBLIC_*
// values into the app when it is bundled, so each one has to be read as
// process.env.EXPO_PUBLIC_... in full, and a change needs a restart of
// `npx expo start`. Everything here ends up inside the app: never put the
// Supabase secret key in it.

function clean(value: string | undefined) {
  const v = value?.trim() ?? "";
  // The examples in .env.example count as not filled in.
  return /your-project-ref|^https?:\/\/(?:<|your)/i.test(v) ? "" : v;
}

function isUrl(value: string) {
  return /^https?:\/\/[^\s/]+/i.test(value);
}

// The website's address, which also serves the API (/api/v1).
export const API_URL = clean(process.env.EXPO_PUBLIC_API_URL).replace(/\/+$/, "");
// Just the project URL (https://abcdefgh.supabase.co): a copied URL sometimes
// brings along an API path such as /rest/v1/, which supabase-js would add its
// own paths after.
export const SUPABASE_URL = clean(process.env.EXPO_PUBLIC_SUPABASE_URL)
  .replace(/[?#].*$/, "")
  .replace(/\/(?:rest|auth|storage|functions|realtime|graphql)\/v1(?:\/.*)?$/i, "")
  .replace(/\/+$/, "");
export const SUPABASE_PUBLISHABLE_KEY = clean(process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

export type EnvProblem = { name: string; problem: string };

// What is missing or wrong, for the setup screen. Empty when all is well.
export function envProblems(): EnvProblem[] {
  const out: EnvProblem[] = [];
  if (!API_URL) out.push({ name: "EXPO_PUBLIC_API_URL", problem: "Missing: the website's address." });
  else if (!isUrl(API_URL)) out.push({ name: "EXPO_PUBLIC_API_URL", problem: "Should start with http:// or https://." });
  if (!SUPABASE_URL) out.push({ name: "EXPO_PUBLIC_SUPABASE_URL", problem: "Missing: your Supabase project URL." });
  else if (!isUrl(SUPABASE_URL)) out.push({ name: "EXPO_PUBLIC_SUPABASE_URL", problem: "Should start with https://." });
  else if (/supabase\.com\/dashboard/i.test(SUPABASE_URL)) {
    out.push({
      name: "EXPO_PUBLIC_SUPABASE_URL",
      problem: "This is the dashboard's address. Use your Project URL, like https://abcdefgh.supabase.co.",
    });
  }
  if (!SUPABASE_PUBLISHABLE_KEY) {
    out.push({ name: "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY", problem: "Missing: your Supabase publishable key." });
  } else if (/^sb_secret_/.test(SUPABASE_PUBLISHABLE_KEY) || isServiceRoleJwt(SUPABASE_PUBLISHABLE_KEY)) {
    out.push({
      name: "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      problem: "This is the secret key. Use the publishable key: the secret key must never go in the app.",
    });
  }
  return out;
}

export const isConfigured = envProblems().length === 0;

// Older projects' keys are JWTs; the "service_role" one is secret.
function isServiceRoleJwt(key: string) {
  const payload = key.split(".")[1];
  if (!payload || typeof atob !== "function") return false;
  try {
    return /"role"\s*:\s*"service_role"/.test(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return false;
  }
}

// A page on the website, such as siteUrl(`/jobs/${id}`) for a request's
// private link.
export function siteUrl(path = "/") {
  return `${API_URL}${path.startsWith("/") ? path : `/${path}`}`;
}
