"use client";

import { createContext, use, type ReactNode } from "react";
import { emptyCatalog } from "@/lib/data";
import type { Catalog } from "@/lib/types";

const CatalogContext = createContext<Catalog>(emptyCatalog);

// Shares the public catalog (loaded once in the root layout) with every
// client component, such as the search boxes.
export function CatalogProvider({ catalog, children }: { catalog: Catalog; children: ReactNode }) {
  return <CatalogContext value={catalog}>{children}</CatalogContext>;
}

export function useCatalog() {
  return use(CatalogContext);
}
