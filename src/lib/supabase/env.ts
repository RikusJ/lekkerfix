// Supabase connection settings, read from .env.local (see README). Names
// match what the Supabase dashboard's "Connect" panel shows for Next.js. The
// older anon and service_role keys work too.
export function supabaseEnv() {
  const url = projectUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const publishableKey = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim();
  const secretKey = (process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY)?.trim();
  // The dashboard's own address is a common mix-up for the project URL.
  if (!url || /supabase\.com\/dashboard/i.test(url) || !publishableKey || !secretKey) return null;
  return { url, publishableKey, secretKey };
}

export function isSupabaseConfigured() {
  return supabaseEnv() !== null;
}

// The project URL on its own (https://abcdefgh.supabase.co). A copied URL
// sometimes brings along an API path such as /rest/v1/, and supabase-js adds
// its own paths after whatever is there.
function projectUrl(value: string | undefined) {
  return value
    ?.trim()
    .replace(/[?#].*$/, "")
    .replace(/\/(?:rest|auth|storage|functions|realtime|graphql)\/v1(?:\/.*)?$/i, "")
    .replace(/\/+$/, "");
}
