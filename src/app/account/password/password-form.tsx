"use client";

import { useActionState } from "react";
import Link from "next/link";
import { setNewPassword } from "@/app/auth/actions";
import { Field, FormMessage, SubmitButton } from "@/components/form";

export function PasswordForm({ email }: { email: string }) {
  const [state, action] = useActionState(setNewPassword, {});
  if (state.ok) {
    return (
      <div className="space-y-4">
        <FormMessage ok={state.ok} />
        <Link href="/dashboard" className="block rounded-full bg-ink px-6 py-3 text-center font-semibold text-white hover:bg-ink/85">
          Go to your dashboard
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <p className="text-sm text-ink-soft">
        For <strong className="break-all text-ink">{email}</strong>
      </p>
      <FormMessage error={state.error} />
      {/* Helps password managers save the new password against the account. */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <Field label="New password" hint="At least 8 characters.">
        <input name="password" type="password" required minLength={8} autoComplete="new-password" className="input" />
      </Field>
      <Field label="Type it again">
        <input name="confirm" type="password" required minLength={8} autoComplete="new-password" className="input" />
      </Field>
      <SubmitButton className="w-full" pendingText="Saving…">
        Save new password
      </SubmitButton>
    </form>
  );
}
