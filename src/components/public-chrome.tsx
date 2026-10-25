"use client";

import { Suspense, type ReactNode } from "react";
import { usePathname } from "next/navigation";

// Paths that draw their own frame (DashboardShell's slim header), so the
// public header and footer stay out of them.
const DASHBOARD_PATHS = /^\/(business|admin)(\/|$)/;

// The public header or footer, left out of the business and admin areas.
// The path is only known at request time on some pages, so until then this
// shows the public version (globals.css hides it if a dashboard is on the
// page).
export function PublicChrome({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={children}>
      <ForPath>{children}</ForPath>
    </Suspense>
  );
}

function ForPath({ children }: { children: ReactNode }) {
  return DASHBOARD_PATHS.test(usePathname()) ? null : children;
}
