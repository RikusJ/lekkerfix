"use client";

import { useActionState, useEffect, useRef } from "react";
import Link from "next/link";
import { logIn } from "@/app/auth/actions";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { Notice, PasswordInput, type NoticeTone } from "@/components/ui";

export function LoginForm({ next, notice }: { next?: string; notice?: { text: string; tone: NoticeTone } }) {
  const [state, action] = useActionState(logIn, {});
  const form = useRef<HTMLFormElement>(null);

  // After a failed try the password box is empty again: start at the first
  // empty box, so the person can type straight away.
  useEffect(() => {
    if (!state.error) return;
    const boxes = form.current?.querySelectorAll<HTMLInputElement>('input[name="email"], input[name="password"]');
    [...(boxes ?? [])].find((box) => !box.value)?.focus();
  }, [state]);

  return (
    <form ref={form} action={action} noValidate className="grid gap-5">
      {notice && !state.error && <Notice tone={notice.tone}>{notice.text}</Notice>}
      <FormMessage error={state.error} />
      {next && <input type="hidden" name="next" value={next} />}
      <Field label="Email address">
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
      <div>
        <Field label="Password">
          <PasswordInput name="password" required autoComplete="current-password" />
        </Field>
        <Link href="/forgot-password" className="link mt-1 inline-flex min-h-11 items-center" data-testid="login-forgot">
          Forgot your password?
        </Link>
      </div>
      <SubmitButton className="w-full" pendingText="Logging in…" data-testid="login-submit">
        Log in
      </SubmitButton>
    </form>
  );
}
