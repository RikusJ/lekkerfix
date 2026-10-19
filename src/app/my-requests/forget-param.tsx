"use client";

import { useEffect } from "react";

// Takes a one-time flag such as ?welcome=1 out of the address once it has
// been shown, so a refresh or a bookmark doesn't show it again.
export function ForgetParam({ name }: { name: string }) {
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(name)) return;
    url.searchParams.delete(name);
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, [name]);
  return null;
}
