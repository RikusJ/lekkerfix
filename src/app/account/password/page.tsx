import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell, FormSkeleton } from "@/components/auth-shell";
import { requireAccount } from "@/lib/server/auth";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Choose a new password" };

export default function NewPasswordPage() {
  return (
    <AuthShell title="Choose a new password">
      <Suspense fallback={<FormSkeleton rows={2} />}>
        <SignedIn />
      </Suspense>
    </AuthShell>
  );
}

async function SignedIn() {
  const account = await requireAccount("/account/password");
  return <PasswordForm email={account.email} />;
}
