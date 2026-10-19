"use client";

import { useActionState } from "react";
import { setNewPassword } from "@/app/auth/actions";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { ButtonLink, PasswordInput } from "@/components/ui";

export function PasswordForm({ email }: { email: string }) {
  const [state, action] = useActionState(setNewPassword, {});
  if (state.ok) {
    return (
      <div className="grid gap-5">
        <FormMessage ok={state.ok} />
        {/* /dashboard sends each account to its own area. */}
        <ButtonLink href="/dashboard" size="lg" block data-testid="password-continue">
          Continue
        </ButtonLink>
      </div>
    );
  }
  return (
    <form action={action} noValidate className="grid gap-5">
      <p className="text-ink-soft">
        For <strong className="break-all text-ink">{email}</strong>
      </p>
      <FormMessage error={state.error} />
      {/* Helps password managers save the new password against the account. */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <Field label="New password" hint="At least 8 characters.">
        <PasswordInput name="password" required minLength={8} autoComplete="new-password" />
      </Field>
      <Field label="Type it again">
        <PasswordInput name="confirm" required minLength={8} autoComplete="new-password" />
      </Field>
      <SubmitButton className="w-full" pendingText="Saving…">
        Save new password
      </SubmitButton>
    </form>
  );
}
