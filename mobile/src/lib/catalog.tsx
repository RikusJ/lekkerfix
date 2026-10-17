// The public catalog (services, approved businesses and their listings)
// from GET /api/v1/catalog, shared with every screen like the website's
// <CatalogProvider>. The last copy is kept on the phone, so the app opens
// with it straight away, even offline, and refreshes it in the background.
//
//   const catalog = useCatalog();                       // the Catalog itself
//   const { refresh, refreshing, error } = useCatalogState();
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { emptyCatalog } from "@shared/data";
import type { Catalog } from "@shared/types";
import { api, errorMessage } from "./api";

const STORAGE_KEY = "lekkerfix.catalog.v1";
// Refresh when the app comes back to the foreground after this long.
const STALE_MS = 10 * 60 * 1000;

type Saved = { catalog: Catalog; savedAt: number };

type CatalogState = {
  catalog: Catalog;
  // No copy yet: the first load is still running.
  loading: boolean;
  // A refresh is running (for pull-to-refresh).
  refreshing: boolean;
  // Why the last refresh failed. The saved copy, if any, is still shown.
  error: string | null;
  // When the catalog shown was loaded, or null before the first load.
  updatedAt: number | null;
  refresh: () => Promise<void>;
};

const CatalogContext = createContext<CatalogState | null>(null);

function isCatalog(value: unknown): value is Catalog {
  const c = value as Catalog | null;
  return Boolean(c && Array.isArray(c.services) && Array.isArray(c.businesses) && Array.isArray(c.listings));
}

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [restored, setRestored] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const running = useRef<Promise<void> | null>(null);
  const savedAt = useRef(0);

  const refresh = useCallback(() => {
    // One refresh at a time; later callers wait for the running one.
    if (running.current) return running.current;
    setRefreshing(true);
    const run = api
      .getCatalog()
      .then(async (catalog) => {
        const next = { catalog, savedAt: Date.now() };
        savedAt.current = next.savedAt;
        setSaved(next);
        setError(null);
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      })
      .catch((e: unknown) => setError(errorMessage(e)))
      .finally(() => {
        running.current = null;
        setRefreshing(false);
      });
    running.current = run;
    return run;
  }, []);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!alive || !raw) return;
        const parsed = JSON.parse(raw) as Saved;
        // A fresh answer may have arrived first.
        if (isCatalog(parsed.catalog) && !savedAt.current) {
          savedAt.current = parsed.savedAt;
          setSaved(parsed);
        }
      })
      .catch(() => {})
      .finally(() => alive && setRestored(true));
    void refresh();
    return () => {
      alive = false;
    };
  }, [refresh]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active" && Date.now() - savedAt.current > STALE_MS) void refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  const value = useMemo<CatalogState>(
    () => ({
      catalog: saved?.catalog ?? emptyCatalog,
      loading: !saved && (!restored || refreshing),
      refreshing,
      error,
      updatedAt: saved?.savedAt ?? null,
      refresh,
    }),
    [saved, restored, refreshing, error, refresh],
  );

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalogState() {
  const value = useContext(CatalogContext);
  if (!value) throw new Error("useCatalogState() needs <CatalogProvider> (app/_layout.tsx).");
  return value;
}

// The catalog itself, like the website's useCatalog(). Empty until the
// first load (check useCatalogState().loading and .error).
export function useCatalog() {
  return useCatalogState().catalog;
}
