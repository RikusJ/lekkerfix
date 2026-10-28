"use client";

import { Suspense } from "react";
import { useSignedIn } from "@/components/account-link";
import { ButtonLink, SignupChoice, cardClass } from "@/components/ui";

// The sign-up choice beside the hero search (under it on a phone, so asking
// for help stays first). Someone who is already signed in gets the way back
// to their account instead. Signed-out until the browser knows better.
export function HomeSignup({ className = "" }: { className?: string }) {
  return (
    <Suspense fallback={<SignupChoice className={className} />}>
      <ForVisitor className={className} />
    </Suspense>
  );
}

function ForVisitor({ className }: { className: string }) {
  if (!useSignedIn()) return <SignupChoice className={className} />;
  return (
    <section aria-labelledby="home-account-title" className={cardClass({ panel: true, padding: "lg", className })}>
      <h2 id="home-account-title" className="heading-panel">
        Welcome back
      </h2>
      <p className="mt-2 text-ink-soft">Your requests, messages and details are in your account.</p>
      <ButtonLink href="/dashboard" variant="secondary" size="lg" block className="mt-5" data-testid="home-account">
        Go to my account
      </ButtonLink>
    </section>
  );
}
