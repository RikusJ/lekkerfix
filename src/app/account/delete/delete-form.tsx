"use client";

import { useActionState } from "react";
import { deleteMyAccount } from "@/app/auth/actions";
import { Field, FormMessage, SubmitButton } from "@/components/form";

export function DeleteForm({ email, business }: { email: string; business?: string }) {
  const [state, action] = useActionState(deleteMyAccount, {});
  return (
    <form action={action} className="space-y-4">
      <p className="text-sm text-ink-soft">
        For <strong className="break-all text-ink">{email}</strong>
        {business && (
          <>
            {" "}
            and <strong className="text-ink [overflow-wrap:anywhere]">{business}</strong>
          </>
        )}
      </p>
      <FormMessage error={state.error} />
      <Field label="Type DELETE to confirm">
        <input name="confirm" required autoComplete="off" autoCapitalize="characters" spellCheck={false} className="input" />
      </Field>
      <SubmitButton tone="danger" className="w-full" pendingText="Deleting…">
        Delete my account
      </SubmitButton>
    </form>
  );
}
