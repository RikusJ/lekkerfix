"use client";

import { useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { signUpCustomer } from "@/app/auth/actions";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { Notice, PasswordInput } from "@/components/ui";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The server's checks and words (src/lib/server/signup.ts), run on press
// too, so a slip shows at once and the password doesn't have to be typed
// again. The server still checks everything.
function check(form: FormData) {
  const value = (name: string) => String(form.get(name) ?? "");
  const errors: Record<string, string> = {};
  if (value("name").trim().length < 2) errors.name = "Add your name.";
  if (value("phone").replace(/\D/g, "").length < 9) errors.phone = "Add your mobile number, like 082 123 4567.";
  if (!EMAIL.test(value("email").trim())) errors.email = "Add the email address you'll log in with.";
  if (value("password").length < 8) errors.password = "Use at least 8 characters.";
  return errors;
}

export function CustomerSignupForm({ job }: { job?: string }) {
  const [state, action] = useActionState(signUpCustomer, {});
  const [problems, setProblems] = useState<Record<string, string> | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const errors = problems ?? state.fields ?? {};
  const values = state.values ?? {};

  // After a press that found problems, start at the first one.
  useEffect(() => {
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [problems, state]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    const found = check(new FormData(e.currentTarget));
    if (Object.keys(found).length) {
      e.preventDefault();
      setProblems(found);
    } else {
      setProblems(null);
    }
  }

  return (
    <form ref={form} action={action} onSubmit={onSubmit} noValidate className="grid gap-5">
      {job && (
        <div data-testid="signup-claim-note">
          <Notice tone="peach">The request you just sent will be saved to your account.</Notice>
        </div>
      )}
      {!problems && <FormMessage error={state.error} />}
      {job && <input type="hidden" name="claim" value={job} />}
      <Field label="Your name" error={errors.name}>
        <input name="name" autoComplete="name" defaultValue={values.name} className="input" />
      </Field>
      <Field label="Mobile number" hint="Only the business you choose sees it." error={errors.phone}>
        <input
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="For example: 082 123 4567"
          defaultValue={values.phone}
          className="input"
        />
      </Field>
      <Field label="Email address" hint="You'll use this to log in." error={errors.email}>
        <input
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          defaultValue={values.email}
          className="input"
        />
      </Field>
      <Field label="Choose a password" hint="At least 8 characters." error={errors.password}>
        <PasswordInput name="password" autoComplete="new-password" />
      </Field>
      <div className="grid gap-4 pt-1">
        <SubmitButton className="w-full" pendingText="Creating your account…" data-testid="customer-signup-submit">
          Create my account
        </SubmitButton>
        <Notice tone="leaf">You don&apos;t need an account to ask for help.</Notice>
        <p className="text-center text-body-sm text-ink-soft">
          How we handle your details:{" "}
          <Link href="/privacy" target="_blank" className="link inline-flex min-h-11 items-center">
            Privacy policy<span className="sr-only"> (opens in a new tab)</span>
          </Link>
        </p>
      </div>
    </form>
  );
}
