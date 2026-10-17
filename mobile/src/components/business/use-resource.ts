// Loads something from the API for a business screen, with the ways the
// screens reload it: the first load (a spinner, or an error with Try
// again), pull-to-refresh, and a quiet reload when the screen comes back
// into view or the app comes back to the front.
//
//   const leads = useResource(api.getLeads);
//   if (leads.loading) return <LoadingView />;
//   if (!leads.data) return <ErrorView error={leads.error} onRetry={leads.retry} />;
import { useCallback, useEffect, useRef, useState, type SetStateAction } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { errorMessage } from "@/lib/api";

// Coming back to the front sooner than this after the last reload doesn't
// reload again.
const FOREGROUND_RELOAD_MS = 60_000;

// Calls `run` when the app comes back to the front while this screen is
// showing, at most once a minute. There are no notifications yet, so this
// is how a business sees new requests (or its approval) after switching
// to another app.
export function useOnForeground(run: () => void) {
  const latest = useRef(run);
  const focused = useRef(false);
  const lastRun = useRef(Date.now());

  useEffect(() => {
    latest.current = run;
  });

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      return () => {
        focused.current = false;
      };
    }, []),
  );

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active" || !focused.current || Date.now() - lastRun.current < FOREGROUND_RELOAD_MS) return;
      lastRun.current = Date.now();
      latest.current();
    });
    return () => sub.remove();
  }, []);
}

export function useResource<T>(load: () => Promise<T>, { reloadOnFocus = true } = {}) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);
  // Why the last refresh failed while older data is still shown.
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const latest = useRef(load);
  const alive = useRef(true);
  const loaded = useRef(false);
  const run = useRef(0);

  useEffect(() => {
    latest.current = load;
  });

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const fetch = useCallback(async (mode: "first" | "refresh" | "quiet") => {
    const id = ++run.current;
    if (mode === "refresh") setRefreshing(true);
    try {
      const next = await latest.current();
      // A newer load has started, or the screen has closed.
      if (!alive.current || id !== run.current) return;
      loaded.current = true;
      setData(next);
      setError(null);
      setRefreshError(null);
    } catch (e) {
      if (!alive.current || id !== run.current) return;
      if (!loaded.current) setError(e);
      else if (mode === "refresh") setRefreshError(errorMessage(e));
    } finally {
      if (alive.current && mode === "refresh") setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetch("first");
  }, [fetch]);

  useOnForeground(() => {
    if (loaded.current) void fetch("quiet");
  });

  // An answer the API just gave replaces the data, and wins over any
  // load still on its way.
  const replace = useCallback((next: SetStateAction<T | null>) => {
    run.current++;
    setData(next);
  }, []);

  // Back on this screen after another one: catch up quietly.
  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!focusedOnce.current) {
        focusedOnce.current = true;
        return;
      }
      if (reloadOnFocus && loaded.current) void fetch("quiet");
    }, [fetch, reloadOnFocus]),
  );

  const retry = useCallback(async () => {
    setError(null);
    await fetch("first");
  }, [fetch]);

  return {
    data,
    // Replace the data with an answer the API just gave, such as the
    // request after sending a quote. Takes a value or an update function.
    setData: replace,
    error,
    loading: data === null && error === null,
    refreshing,
    refreshError,
    refresh: useCallback(() => fetch("refresh"), [fetch]),
    reload: useCallback(() => fetch("quiet"), [fetch]),
    retry,
  };
}
