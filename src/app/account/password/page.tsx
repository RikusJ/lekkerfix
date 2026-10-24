import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { connection } from "next/server";
import { AuthShell, FormSkeleton } from "@/components/auth-shell";
import { requireAccount } from "@/lib/server/auth";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

// From "Change password" (the customer's details, the dashboards' Account
// menu) and from the link in a password reset email.
export default function NewPasswordPage() {
  return (
    <AuthShell
      title="Choose a new password"
      footer={
        <p className="flex flex-wrap items-center justify-center gap-x-1 text-ink-soft">
          Changed your mind?
          <Link href="/dashboard" className="link inline-flex min-h-12 items-center px-1.5">
            Back to your account
          </Link>
        </p>
      }
    >
      <Suspense fallback={<FormSkeleton rows={2} />}>
        <SignedIn />
      </Suspense>
    </AuthShell>
  );
}

async function SignedIn() {
  // The session read checks the token's expiry against the clock, so this
  // part waits for the request instead of being prerendered.
  await connection();
  const account = await requireAccount("/account/password");
  return <PasswordForm email={account.email} />;
}
