"use client";

import { Suspense } from "react";
import { useSignedIn } from "@/components/account-link";
import { ButtonLink, signupPaths } from "@/components/ui";

// The second button on the home page's "Need help at home?" panel: signing
// up as a customer, or, for someone already signed in, the way back to their
// account. Signed-out until the browser knows better.
export function HomeAccountAction() {
  const signup = (
    <ButtonLink href={signupPaths.customer.href} variant="on-dark-outline" size="lg">
      {signupPaths.customer.title}
    </ButtonLink>
  );
  return (
    <Suspense fallback={signup}>
      <ForVisitor signup={signup} />
    </Suspense>
  );
}

function ForVisitor({ signup }: { signup: React.ReactNode }) {
  if (!useSignedIn()) return signup;
  return (
    <ButtonLink href="/dashboard" variant="on-dark-outline" size="lg" data-testid="home-account">
      Go to my account
    </ButtonLink>
  );
}
