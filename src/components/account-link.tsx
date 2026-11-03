"use client";

import { Suspense, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { CircleUserRound } from "lucide-react";
import { ButtonLink } from "./ui/button";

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

// Signed in or not, re-read on every navigation (signing in or out ends on
// a new page). Call it inside <Suspense>: the path is only known at request
// time on some pages.
export function useSignedIn() {
  usePathname();
  return useSyncExternalStore(noSubscribe, hasSession, () => false);
}

// The header's "My account" button, once signed in. Signed out there is
// nothing here: like Fresha, Log in and signing up are in the Menu (and on
// the home page). Nothing shows until the path is known.
export function AccountLink() {
  return (
    <Suspense fallback={null}>
      <CurrentAccountLink />
    </Suspense>
  );
}

// "My account", "Account" on phones, and below 380px a round button with the
// person icon (its name is still "Account"; the menu repeats "My account" in
// words). Phones get a little less padding so the logo, this and the Menu
// button fit on one line inside the 16px gutters.
function CurrentAccountLink() {
  if (!useSignedIn()) return null;
  return (
    <ButtonLink
      href="/dashboard"
      variant="on-dark-outline"
      className="whitespace-nowrap max-[429px]:px-3 max-[379px]:w-12 max-[379px]:px-0"
      data-testid="header-account"
    >
      <CircleUserRound className="min-[380px]:hidden" aria-hidden />
      <span className="max-[379px]:sr-only sm:hidden">Account</span>
      <span className="hidden sm:inline">My account</span>
    </ButtonLink>
  );
}
