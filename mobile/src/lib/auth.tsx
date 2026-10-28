// The signed-in account: a business (or admin) for the business screens, or
// a customer, whose requests are saved to their account. Customer accounts
// are optional: nobody needs one to ask for help. Sign-in goes straight to
// Supabase with the publishable key; the account comes from GET /api/v1/me.
// One log in serves both kinds: send customers to My requests and
// everyone else to My business.
//
//   const { session, account, loading, signIn, signOut } = useAuth();
//   const account = await signIn(email, password);
//   if (isCustomer(account)) router.dismissTo("/requests");
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { isAuthRetryableFetchError, type Session } from "@supabase/supabase-js";
import type { CustomerSignupInput } from "@shared/api/contract";
import type { Account, AccountKind } from "@shared/types";
import { ApiError, OFFLINE_MESSAGE, api, errorMessage, setUnauthorizedHandler } from "./api";
import { siteUrl } from "./env";
import { clearAccountRequests, phoneRequestIds, syncAccountRequests } from "./my-requests";
import { colors } from "./theme";
import { AUTH_STORAGE_KEY, supabase } from "./supabase";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Tokens = { accessToken: string; refreshToken: string };

// A customer account. Admins never count as one, whatever their kind.
export function isCustomer(account: Pick<Account, "role" | "kind"> | null | undefined) {
  return account?.kind === "customer" && account.role !== "admin";
}

// What useAuth().signUpCustomer() resolves to. signedIn is false when the
// email must be confirmed first (show "Check your email"), or, with logIn
// true, when the account was made but logging in straight away failed
// (offline, or the session was refused): show "Your account is ready. Log
// in to continue." instead. Signed in, the account is null only when it
// couldn't be loaded yet (see accountError).
export type CustomerSignUpResult = { email: string; signedIn: boolean; account: Account | null; logIn?: boolean };

type AuthValue = {
  session: Session | null;
  // The account with its business or a customer's saved details (null until
  // loaded, or when signed out). account.kind tells customers apart.
  account: Account | null;
  // Restoring the saved session, or loading the account for the first time.
  loading: boolean;
  // Why the account couldn't be loaded, such as being offline. Retry with
  // refreshAccount().
  accountError: string | null;
  // Throws an ApiError with the website's log-in messages. Resolves to the
  // account, or null when it couldn't be loaded yet (see accountError). For
  // a customer, the phone's requests are saved to the account first.
  signIn: (email: string, password: string) => Promise<Account | null>;
  // Opens Google in a browser tab and signs in with the account picked
  // there, making the login the first time. `kind` (from a sign-up screen)
  // makes a new login that kind of account; without it, a new login has
  // account.chooseKind and must call chooseKind(). "cancelled" when the tab
  // was closed. Throws an ApiError.
  signInWithGoogle: (kind?: AccountKind) => Promise<Account | null | "cancelled">;
  // A new Google login says once whether it's a customer or a business.
  chooseKind: (kind: AccountKind) => Promise<Account>;
  // POST /signup/customer with the phone's requests to save to the new
  // account, then signs in when Supabase allows it straight away. Throws an
  // ApiError with field messages (name, phone, email, password).
  signUpCustomer: (input: Omit<CustomerSignupInput, "claim">) => Promise<CustomerSignUpResult>;
  signOut: () => Promise<void>;
  refreshAccount: () => Promise<Account | null>;
  // For sign-up: POST /signup returns the new session's tokens.
  setSessionFromTokens: (tokens: Tokens) => Promise<Account | null>;
  // Opens the website's "Forgot your password?" page in a browser tab. The
  // reset has to start in the browser: the website finishes it there
  // (PKCE), so a reset asked for from the app itself couldn't be completed.
  openPasswordReset: () => Promise<void>;
  // DELETE /me, then signs the phone out. Throws an ApiError.
  deleteAccount: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [restoring, setRestoring] = useState(true);
  const [account, setAccount] = useState<Account | null>(null);
  const [accountError, setAccountError] = useState<string | null>(null);
  const userId = session?.user.id ?? null;
  // The user the account state belongs to, so a late answer for someone
  // who has since signed out is dropped.
  const currentUser = useRef<string | null>(null);
  const inFlight = useRef<{ userId: string; promise: Promise<Account | null> } | null>(null);

  useEffect(() => {
    // Fires once with the saved session (INITIAL_SESSION), then on every
    // sign-in, refresh and sign-out.
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setRestoring(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const signOutLocally = useCallback(async () => {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) {
      // Couldn't reach Supabase to end the session: forget it on the phone anyway.
      await AsyncStorage.removeItem(AUTH_STORAGE_KEY).catch(() => {});
      setSession(null);
    }
  }, []);

  // A 401 from the API means the session is no longer valid.
  useEffect(() => {
    setUnauthorizedHandler(() => void signOutLocally());
    return () => setUnauthorizedHandler(null);
  }, [signOutLocally]);

  const loadAccount = useCallback((forUser: string) => {
    if (inFlight.current?.userId === forUser) return inFlight.current.promise;
    const promise = api
      .getMe()
      .then(({ account }) => {
        if (currentUser.current !== forUser) return null;
        setAccount(account);
        setAccountError(null);
        return account;
      })
      .catch((e: unknown) => {
        if (currentUser.current === forUser && !(e instanceof ApiError && e.status === 401)) {
          setAccountError(errorMessage(e));
        }
        return null;
      })
      .finally(() => {
        if (inFlight.current?.promise === promise) inFlight.current = null;
      });
    inFlight.current = { userId: forUser, promise };
    return promise;
  }, []);

  useEffect(() => {
    currentUser.current = userId;
    if (!userId) {
      inFlight.current = null;
      setAccount(null);
      setAccountError(null);
      clearAccountRequests();
      return;
    }
    void loadAccount(userId);
  }, [userId, loadAccount]);

  // Saves the phone's requests to a customer's account (they're already
  // shown to anyone holding the phone). Never a reason to fail a log in:
  // My requests tries again when it checks for news.
  const claimPhoneRequests = useCallback(async (signedIn: Account | null) => {
    if (isCustomer(signedIn)) await syncAccountRequests().catch(() => {});
    return signedIn;
  }, []);

  const refreshAccount = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    const id = data.session?.user.id;
    if (!id) return null;
    currentUser.current = id;
    setAccountError(null);
    return loadAccount(id);
  }, [loadAccount]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const address = email.trim().toLowerCase();
      if (!EMAIL.test(address) || !password) throw new ApiError(400, "Enter your email and password.");
      const { data, error } = await supabase.auth.signInWithPassword({ email: address, password });
      if (error) {
        if (isAuthRetryableFetchError(error)) throw new ApiError(0, OFFLINE_MESSAGE);
        if (error.code === "email_not_confirmed") {
          throw new ApiError(403, "Please confirm your email first. We sent you a link when you signed up.");
        }
        if (error.status === 429) throw new ApiError(429, "Too many tries. Wait a minute and try again.");
        throw new ApiError(400, "That email and password don't match.");
      }
      currentUser.current = data.user.id;
      setSession(data.session);
      return claimPhoneRequests(await loadAccount(data.user.id));
    },
    [loadAccount, claimPhoneRequests],
  );

  const chooseKind = useCallback(
    async (kind: AccountKind) => {
      const { account: chosen } = await api.chooseKind(kind, kind === "customer" ? await phoneRequestIds() : undefined);
      setAccount(chosen);
      return chosen;
    },
    [],
  );

  const signInWithGoogle = useCallback(
    async (kind?: AccountKind): Promise<Account | null | "cancelled"> => {
      // lekkerfix://auth-callback in the app; exp://…/--/auth-callback in
      // Expo Go. Both must be in Supabase's Redirect URLs.
      const redirectTo = Linking.createURL("auth-callback");
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: "select_account" } },
      });
      if (error || !data.url) {
        if (error && isAuthRetryableFetchError(error)) throw new ApiError(0, OFFLINE_MESSAGE);
        throw new ApiError(503, "Google sign-in isn't available right now. Log in with your email instead.");
      }
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== "success") return "cancelled";
      const back = new URL(result.url.replace(/#/, "?"));
      const code = back.searchParams.get("code");
      if (!code) throw new ApiError(400, back.searchParams.get("error_description") ?? "Google didn't sign you in. Try again.");
      const exchanged = await supabase.auth.exchangeCodeForSession(code);
      if (exchanged.error || !exchanged.data.session) {
        if (exchanged.error && isAuthRetryableFetchError(exchanged.error)) throw new ApiError(0, OFFLINE_MESSAGE);
        throw new ApiError(401, "Google didn't sign you in. Try again.");
      }
      const user = exchanged.data.session.user.id;
      currentUser.current = user;
      setSession(exchanged.data.session);
      let signedIn = await loadAccount(user);
      if (signedIn?.chooseKind && kind) signedIn = await chooseKind(kind).catch(() => signedIn);
      return claimPhoneRequests(signedIn);
    },
    [loadAccount, chooseKind, claimPhoneRequests],
  );

  const setSessionFromTokens = useCallback(
    async ({ accessToken, refreshToken }: Tokens) => {
      const { data, error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
      if (error || !data.session) {
        if (error && isAuthRetryableFetchError(error)) throw new ApiError(0, OFFLINE_MESSAGE);
        throw new ApiError(401, "Your account is ready. Log in to continue.");
      }
      currentUser.current = data.session.user.id;
      setSession(data.session);
      return loadAccount(data.session.user.id);
    },
    [loadAccount],
  );

  const signUpCustomer = useCallback(
    async (input: Omit<CustomerSignupInput, "claim">): Promise<CustomerSignUpResult> => {
      const result = await api.signUpCustomer({ ...input, claim: await phoneRequestIds() });
      if (!result.session) return { email: result.email, signedIn: false, account: null };
      // The account exists from here on, so a failure to log in is not a
      // failed sign-up: trying again would only answer 409.
      let signedIn: Account | null;
      try {
        signedIn = await setSessionFromTokens(result.session);
      } catch {
        return { email: result.email, signedIn: false, account: null, logIn: true };
      }
      return { email: result.email, signedIn: true, account: await claimPhoneRequests(signedIn) };
    },
    [setSessionFromTokens, claimPhoneRequests],
  );

  const openPasswordReset = useCallback(async () => {
    await WebBrowser.openBrowserAsync(siteUrl("/forgot-password"), { toolbarColor: colors.white, controlsColor: colors.brand600 });
  }, []);

  const deleteAccount = useCallback(async () => {
    await api.deleteMe();
    await signOutLocally();
  }, [signOutLocally]);

  const value = useMemo<AuthValue>(
    () => ({
      session,
      account,
      loading: restoring || (Boolean(userId) && !account && !accountError),
      accountError,
      signIn,
      signInWithGoogle,
      chooseKind,
      signUpCustomer,
      signOut: signOutLocally,
      refreshAccount,
      setSessionFromTokens,
      openPasswordReset,
      deleteAccount,
    }),
    [
      session,
      account,
      restoring,
      userId,
      accountError,
      signIn,
      signInWithGoogle,
      chooseKind,
      signUpCustomer,
      signOutLocally,
      refreshAccount,
      setSessionFromTokens,
      openPasswordReset,
      deleteAccount,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth() needs <AuthProvider> (app/_layout.tsx).");
  return value;
}
