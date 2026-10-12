"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CircleUserRound } from "lucide-react";

const noSubscribe = () => () => {};

// Supabase keeps the session in a readable cookie, so the header can tell
// whether someone is signed in without asking the server. Pages check
// properly before showing anything private.
function hasSession() {
  return document.cookie.split(";").some((c) => {
    const name = c.trim().split("=")[0];
    return name.startsWith("sb-") && name.includes("-auth-token") && !name.endsWith("code-verifier");
  });
}

export function AccountLink() {
  // Re-read on every navigation: signing in or out ends on a new page.
  usePathname();
  const signedIn = useSyncExternalStore(noSubscribe, hasSession, () => false);
  const href = signedIn ? "/dashboard" : "/login";
  const label = signedIn ? "Dashboard" : "Log in";
  return (
    <>
      <Link
        href={href}
        aria-label={label}
        className="grid size-10 place-items-center rounded-full text-ink-soft hover:bg-canvas hover:text-ink sm:hidden"
      >
        <CircleUserRound className="size-5" />
      </Link>
      <Link href={href} className="hidden rounded-full px-3 py-2 text-ink-soft hover:text-ink sm:block">
        {label}
      </Link>
    </>
  );
}
