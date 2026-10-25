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

// The header's account buttons: "Log in" (desktop) and "Sign up", or "My
// account" once signed in. They show the signed-out pair until the path is
// known.
export function AccountLink() {
  return (
    <Suspense fallback={<Links signedIn={false} />}>
      <CurrentAccountLink />
    </Suspense>
  );
}

function CurrentAccountLink() {
  return <Links signedIn={useSignedIn()} />;
}

// Phones get a little less padding so the logo, this and the Menu button fit
// on one line inside the 16px gutters.
const fit = "whitespace-nowrap max-[429px]:px-3";

function Links({ signedIn }: { signedIn: boolean }) {
  if (signedIn) {
    // "My account", "Account" on phones, and below 380px a round button with
    // the person icon (its name is still "Account"; the menu sheet repeats
    // "My account" in words).
    return (
      <ButtonLink
        href="/dashboard"
        variant="secondary"
        className={`${fit} max-[379px]:w-12 max-[379px]:px-0`}
        data-testid="header-account"
      >
        <CircleUserRound className="min-[380px]:hidden" aria-hidden />
        <span className="max-[379px]:sr-only sm:hidden">Account</span>
        <span className="hidden sm:inline">My account</span>
      </ButtonLink>
    );
  }
  return (
    <>
      <ButtonLink href="/login" variant="secondary" className={`${fit} max-lg:hidden`} data-testid="header-login">
        Log in
      </ButtonLink>
      <ButtonLink href="/signup" className={fit} data-testid="header-signup">
        Sign up
      </ButtonLink>
    </>
  );
}
