"use client";

import { useActionState } from "react";
import { sendResetLink } from "@/app/auth/actions";
import { Field, FormMessage, SubmitButton } from "@/components/form";

export function ForgotForm() {
  const [state, action] = useActionState(sendResetLink, {});
  return (
    <form action={action} className="space-y-4">
      <FormMessage error={state.error} ok={state.ok} />
      <Field label="Email">
        <input name="email" type="email" required autoComplete="email" defaultValue={state.values?.email} className="input" />
      </Field>
      <SubmitButton className="w-full" pendingText="Sending…">
        Email me a link
      </SubmitButton>
    </form>
  );
}
