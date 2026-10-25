"use client";

import { useActionState } from "react";
import { deleteMyAccount } from "@/app/auth/actions";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { ButtonLink } from "@/components/ui";

export function DeleteForm({ email, business }: { email: string; business?: string }) {
  const [state, action] = useActionState(deleteMyAccount, {});
  return (
    <form action={action} noValidate className="grid gap-5">
      <p>
        For <strong className="break-all">{email}</strong>
        {business && (
          <>
            {" "}
            and <strong className="[overflow-wrap:anywhere]">{business}</strong>
          </>
        )}
      </p>
      <FormMessage error={state.error} />
      <Field label="Type DELETE to confirm" hint="In capital letters.">
        <input name="confirm" required autoComplete="off" autoCapitalize="characters" spellCheck={false} className="input" />
      </Field>
      <div className="grid gap-3">
        <SubmitButton tone="danger" className="w-full" pendingText="Deleting…">
          Delete my account
        </SubmitButton>
        {/* /dashboard sends each account back to its own area. */}
        <ButtonLink href="/dashboard" variant="secondary" size="lg" block>
          Keep my account
        </ButtonLink>
      </div>
    </form>
  );
}
