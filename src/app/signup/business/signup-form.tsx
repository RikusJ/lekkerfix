"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { signUpBusiness } from "@/app/auth/actions";
import { focusQuietly } from "@/components/combobox";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { LocationField } from "@/components/location-field";
import { ServiceSelect } from "@/components/service-select";
import { PasswordInput } from "@/components/ui";
import { radiusOptions } from "@/lib/data";
import type { Service } from "@/lib/types";

// One column in three short groups. The server checks every field and the
// form shows its words under each one.
export function SignupForm({ services }: { services: Service[] }) {
  const [state, action] = useActionState(signUpBusiness, {});
  const errors = state.fields ?? {};
  const values = state.values ?? {};
  const form = useRef<HTMLFormElement>(null);

  // After a press that found problems, start at the first one.
  useEffect(() => {
    focusQuietly(form.current?.querySelector<HTMLElement>('[aria-invalid="true"]'));
  }, [state]);

  return (
    <form ref={form} action={action} noValidate className="grid gap-8">
      <FormMessage error={state.error} />
      <Group title="Your business">
        <Field label="Business name" hint="Or your own name if you work for yourself." error={errors.name}>
          <input name="name" required autoComplete="organization" defaultValue={values.name} className="input" />
        </Field>
        <Field label="Main service" hint="You can add more services later." error={errors.service}>
          <ServiceSelect name="service" services={services} defaultValue={values.service} required />
        </Field>
        <LocationField
          name="base"
          label="Where do you work from?"
          hint="Start typing your suburb or street, then choose it from the list."
          defaultValue={
            values.baseLabel
              ? {
                  label: values.baseLabel,
                  lat: values.baseLat ? Number(values.baseLat) : undefined,
                  lng: values.baseLng ? Number(values.baseLng) : undefined,
                }
              : undefined
          }
          error={errors.baseLabel}
        />
        <Field
          label="Business address"
          optional
          hint="Only if customers can come to you, like a shop or workshop. It shows on your page with directions. Leave it empty if you work from home."
          error={errors.address}
        >
          <input
            name="address"
            maxLength={200}
            autoComplete="street-address"
            placeholder="For example: 12 Main Road, Claremont"
            defaultValue={values.address}
            className="input"
          />
        </Field>
        <Field label="How far will you travel?" error={errors.radiusKm}>
          <select name="radiusKm" defaultValue={values.radiusKm ?? "20"} className="input">
            {radiusOptions.map((km) => (
              <option key={km} value={km}>
                Up to {km} km
              </option>
            ))}
          </select>
        </Field>
      </Group>

      <Group title="About you">
        <Field label="Your name" error={errors.contactName}>
          <input name="contactName" required autoComplete="name" defaultValue={values.contactName} className="input" />
        </Field>
        <Field label="Mobile number" hint="Only shown to customers who send you a request." error={errors.phone}>
          <input
            name="phone"
            type="tel"
            inputMode="tel"
            required
            autoComplete="tel"
            placeholder="For example: 082 123 4567"
            defaultValue={values.phone}
            className="input"
          />
        </Field>
      </Group>

      <Group title="Your login">
        <Field label="Email address" hint="You'll log in with this." error={errors.email}>
          <input
            name="email"
            type="email"
            inputMode="email"
            required
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            defaultValue={values.email}
            className="input"
          />
        </Field>
        <Field label="Choose a password" hint="At least 8 characters." error={errors.password}>
          <PasswordInput name="password" required minLength={8} autoComplete="new-password" />
        </Field>
      </Group>

      <div className="grid gap-4">
        <SubmitButton className="w-full" pendingText="Creating your account…">
          Create my business account
        </SubmitButton>
        <p className="flex items-start gap-2.5 text-body-sm text-ink-soft">
          <BadgeCheck className="mt-0.5 size-[1.375rem] shrink-0 text-leaf" aria-hidden />
          We check every business before it appears on LekkerFix. You can set up your services while you wait.
        </p>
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

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="grid min-w-0 gap-5">
      <legend className="heading-3 mb-4 w-full border-b border-line pb-2">{title}</legend>
      {children}
    </fieldset>
  );
}
