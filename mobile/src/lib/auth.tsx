// The signed-in business account, for the business screens. Customers
// don't have accounts. Sign-in goes straight to Supabase with the
// publishable key; the account and its business come from GET /api/v1/me.
//
//   const { session, account, loading, signIn, signOut } = useAuth();
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { isAuthRetryableFetchError, type Session } from "@supabase/supabase-js";
import type { Account } from "@shared/types";
import { ApiError, OFFLINE_MESSAGE, api, errorMessage, setUnauthorizedHandler } from "./api";
import { API_URL } from "./env";
import { AUTH_STORAGE_KEY, supabase } from "./supabase";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Tokens = { accessToken: string; refreshToken: string };

type AuthValue = {
  session: Session | null;
  // The account and its business (null until loaded, or when signed out).
  account: Account | null;
  // Restoring the saved session, or loading the account for the first time.
  loading: boolean;
  // Why the account couldn't be loaded, such as being offline. Retry with
  // refreshAccount().
  accountError: string | null;
  // Throws an ApiError with the website's log-in messages. Resolves to the
  // account, or null when it couldn't be loaded yet (see accountError).
  signIn: (email: string, password: string) => Promise<Account | null>;
  signOut: () => Promise<void>;
  refreshAccount: () => Promise<Account | null>;
  // For sign-up: POST /signup returns the new session's tokens.
  setSessionFromTokens: (tokens: Tokens) => Promise<Account | null>;
  // Emails a link to choose a new password, which opens the website.
  // Resolves to the message to show; throws an ApiError.
  resetPassword: (email: string) => Promise<string>;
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
      return;
    }
    void loadAccount(userId);
  }, [userId, loadAccount]);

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
      return loadAccount(data.user.id);
    },
    [loadAccount],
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

  const resetPassword = useCallback(async (email: string) => {
    const address = email.trim().toLowerCase();
    if (!EMAIL.test(address)) throw new ApiError(400, "Enter the email address you log in with.");
    const { error } = await supabase.auth.resetPasswordForEmail(address, {
      redirectTo: `${API_URL}/auth/callback?next=/account/password`,
    });
    if (error && isAuthRetryableFetchError(error)) throw new ApiError(0, OFFLINE_MESSAGE);
    if (error?.status === 429) throw new ApiError(429, "Too many emails sent. Wait a few minutes and try again.");
    // Same answer whether or not the account exists, like the website.
    return `If there's an account for ${address}, we've emailed it a link to choose a new password.`;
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
      signOut: signOutLocally,
      refreshAccount,
      setSessionFromTokens,
      resetPassword,
      deleteAccount,
    }),
    [
      session,
      account,
      restoring,
      userId,
      accountError,
      signIn,
      signOutLocally,
      refreshAccount,
      setSessionFromTokens,
      resetPassword,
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
