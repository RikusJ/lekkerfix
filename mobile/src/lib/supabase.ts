// The app's Supabase client, used only to sign people in and out (with a
// password or with Google) and to keep their session fresh. Everything else goes through the website's API
// (src/lib/api.ts), which decides who sees what. It uses the publishable
// key; the secret key never goes in the app.
import { AppState, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./env";

// Where the session is kept (AsyncStorage on the phone, localStorage on
// the web).
export const AUTH_STORAGE_KEY = "lekkerfix.auth";

// Placeholders keep createClient from throwing before .env is filled in;
// the root layout shows the setup screen instead of using it.
export const supabase = createClient(
  SUPABASE_URL || "https://not-set-up.invalid",
  SUPABASE_PUBLISHABLE_KEY || "not-set-up",
  {
    auth: {
      storage: AsyncStorage,
      storageKey: AUTH_STORAGE_KEY,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      // Signing in with Google comes back with a one-time code, swapped for
      // the session with a secret kept in storage (useAuth().signInWithGoogle).
      flowType: "pkce",
    },
  },
);

// Refresh the session only while the app is in the foreground, as
// Supabase's React Native guide recommends. Registered once.
if (Platform.OS !== "web") {
  AppState.addEventListener("change", (state) => {
    if (state === "active") supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
