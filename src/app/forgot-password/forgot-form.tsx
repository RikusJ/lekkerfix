"use client";

import { useActionState } from "react";
import { sendResetLink } from "@/app/auth/actions";
import { Field, FormMessage, SubmitButton } from "@/components/form";

export function ForgotForm() {
  const [state, action] = useActionState(sendResetLink, {});
  return (
    <form action={action} noValidate className="grid gap-5">
      <FormMessage error={state.error} ok={state.ok} />
      <Field label="Email address" hint="The one you log in with.">
        <input
          name="email"
          type="email"
          inputMode="email"
          required
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          defaultValue={state.values?.email}
          className="input"
        />
      </Field>
      <SubmitButton className="w-full" pendingText="Sending…">
        Email me a link
      </SubmitButton>
    </form>
  );
}
