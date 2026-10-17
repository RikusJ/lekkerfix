"use client";

import { useActionState } from "react";
import Link from "next/link";
import { signUpBusiness } from "@/app/auth/actions";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { LocationField } from "@/components/location-field";
import { ServiceSelect } from "@/components/service-select";
import { radiusOptions } from "@/lib/data";
import type { Service } from "@/lib/types";

export function SignupForm({ services }: { services: Service[] }) {
  const [state, action] = useActionState(signUpBusiness, {});
  const errors = state.fields ?? {};
  const values = state.values ?? {};

  return (
    <form action={action} className="grid gap-5 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <FormMessage error={state.error} />
      </div>
      <Field label="Your name" error={errors.contactName}>
        <input name="contactName" required autoComplete="name" defaultValue={values.contactName} className="input" />
      </Field>
      <Field label="Business name" hint="Or your own name if you work for yourself." error={errors.name}>
        <input name="name" required autoComplete="organization" defaultValue={values.name} className="input" />
      </Field>
      <Field label="Main service" className="sm:col-span-2" error={errors.service}>
        <ServiceSelect name="service" services={services} defaultValue={values.service} required />
      </Field>
      <div className="sm:col-span-2">
        <LocationField
          name="base"
          label="Where do you work from?"
          placeholder="Your suburb or street address"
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
      </div>
      <Field label="How far will you travel?" error={errors.radiusKm}>
        <select name="radiusKm" defaultValue={values.radiusKm ?? "20"} className="input">
          {radiusOptions.map((km) => (
            <option key={km} value={km}>
              Up to {km} km
            </option>
          ))}
        </select>
      </Field>
      <Field label="Mobile number" hint="Only shown to customers who book you." error={errors.phone}>
        <input name="phone" type="tel" required autoComplete="tel" defaultValue={values.phone} className="input" />
      </Field>
      <Field label="Email" hint="You'll log in with this." error={errors.email}>
        <input name="email" type="email" required autoComplete="email" defaultValue={values.email} className="input" />
      </Field>
      <Field label="Password" hint="At least 8 characters." error={errors.password}>
        <input name="password" type="password" required minLength={8} autoComplete="new-password" className="input" />
      </Field>
      <div className="sm:col-span-2">
        <SubmitButton tone="brand" className="w-full" pendingText="Creating your account…">
          Create my business account
        </SubmitButton>
        <p className="mt-3 text-center text-xs text-ink-soft">
          We check every business before it appears on LekkerFix. You can set up your services while you wait.
        </p>
        <p className="mt-2 text-center text-xs text-ink-soft">
          How we handle your details:{" "}
          <Link href="/privacy" target="_blank" className="font-medium text-brand-700 hover:underline">
            privacy policy
          </Link>
          .
        </p>
      </div>
    </form>
  );
}
