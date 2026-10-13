"use client";

import { useActionState } from "react";
import Link from "next/link";
import { logIn } from "@/app/auth/actions";
import { Field, FormMessage, SubmitButton } from "@/components/form";

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [state, action] = useActionState(logIn, {});
  return (
    <form action={action} className="space-y-4">
      {notice && !state.error && <p className="rounded-2xl bg-canvas px-4 py-3 text-sm">{notice}</p>}
      <FormMessage error={state.error} />
      {next && <input type="hidden" name="next" value={next} />}
      <Field label="Email">
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          defaultValue={state.values?.email}
          className="input"
        />
      </Field>
      <div>
        <Field label="Password">
          <input name="password" type="password" required autoComplete="current-password" className="input" />
        </Field>
        <Link href="/forgot-password" className="mt-2 inline-block text-sm font-medium text-brand-700 hover:underline">
          Forgot your password?
        </Link>
      </div>
      <SubmitButton className="w-full" pendingText="Logging in…">
        Log in
      </SubmitButton>
    </form>
  );
}
