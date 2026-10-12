"use client";

import { Suspense, useSyncExternalStore } from "react";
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

// The path is only known at request time on some pages, so the link waits
// for it behind <Suspense>, showing "Log in" until then.
export function AccountLink() {
  return (
    <Suspense fallback={<Links signedIn={false} />}>
      <CurrentAccountLink />
    </Suspense>
  );
}

function CurrentAccountLink() {
  // Re-read on every navigation: signing in or out ends on a new page.
  usePathname();
  const signedIn = useSyncExternalStore(noSubscribe, hasSession, () => false);
  return <Links signedIn={signedIn} />;
}

function Links({ signedIn }: { signedIn: boolean }) {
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
