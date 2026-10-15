// Loads something from the API for a business screen, with the three ways
// the screens reload it: the first load (a spinner, or an error with Try
// again), pull-to-refresh, and a quiet reload when the screen comes back
// into view.
//
//   const leads = useResource(api.getLeads);
//   if (leads.loading) return <LoadingView />;
//   if (!leads.data) return <ErrorView error={leads.error} onRetry={leads.retry} />;
import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { errorMessage } from "@/lib/api";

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
    // request after sending a quote.
    setData,
    error,
    loading: data === null && error === null,
    refreshing,
    refreshError,
    refresh: useCallback(() => fetch("refresh"), [fetch]),
    reload: useCallback(() => fetch("quiet"), [fetch]),
    retry,
  };
}
