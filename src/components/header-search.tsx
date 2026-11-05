"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { useCatalog } from "./catalog-provider";
import { SearchPill, emptySearch, searchFromParams } from "./search-pill";
import { readLocation, readWhen, whenOptions } from "@/lib/urls";

// Pages with a search of their own, or where one would get in the way.
const NO_SEARCH = /^\/($|login|signup|forgot-password|welcome|auth|request)/;

// The header's search, like Fresha's: on wide screens the compact bar in
// the middle of the header; on phones and tablets a slim box under the
// logo that opens the full search. On the results page it shows the
// current search. Not on the home page, which has the big one.
export function HeaderSearch() {
  return (
    <Suspense fallback={null}>
      <ForPath />
    </Suspense>
  );
}

function ForPath() {
  const pathname = usePathname();
  const params = useSearchParams();
  const catalog = useCatalog();
  const [open, setOpen] = useState(false);
  const [openFor, setOpenFor] = useState(pathname);
  // Following a link closes the phone search.
  if (open && openFor !== pathname) {
    setOpen(false);
    setOpenFor(pathname);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (NO_SEARCH.test(pathname)) return null;
  const onResults = pathname === "/pros";
  const initial = onResults ? searchFromParams(params, catalog, { location: readLocation(params), when: readWhen(params) }) : emptySearch;
  // Reset the boxes when the search in the address changes.
  const key = onResults ? params.toString() : pathname;
  const summary = [
    initial.what.q || "Any service",
    initial.where.label || "Anywhere",
    whenOptions.find((w) => w.value === initial.when)?.label ?? "Any time",
  ];

  return (
    <>
      <div className="mx-auto w-full max-w-[40rem] min-w-0 flex-1 max-lg:hidden">
        <SearchPill key={key} initial={initial} size="sm" idPrefix="header-search" />
      </div>
      <div className="order-last w-full pb-3 lg:hidden">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="header-search-panel"
          onClick={() => {
            setOpenFor(pathname);
            setOpen((o) => !o);
          }}
          className="flex min-h-13 w-full cursor-pointer items-center gap-3 rounded-input border-[1.5px] border-control bg-white px-4 text-left text-ink hover:border-heading"
          data-testid="header-search-open"
        >
          {open ? <X className="size-[1.375rem] shrink-0" aria-hidden /> : <Search className="size-[1.375rem] shrink-0" aria-hidden />}
          <span className="min-w-0 flex-1 truncate">
            <span className="font-bold">{open ? "Close search" : summary[0]}</span>
            {!open && <span className="text-ink-soft"> · {summary.slice(1).join(" · ")}</span>}
          </span>
        </button>
        <div id="header-search-panel" hidden={!open} className="pt-3">
          {open && <SearchPill key={key} initial={initial} size="lg" idPrefix="header-search-phone" onSearch={() => setOpen(false)} />}
        </div>
      </div>
    </>
  );
}
