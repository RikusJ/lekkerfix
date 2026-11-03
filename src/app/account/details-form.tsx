"use client";

import { useActionState, useEffect, useRef } from "react";
import { saveMyDetails } from "@/app/auth/actions";
import { focusQuietly } from "@/components/combobox";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { LocationField } from "@/components/location-field";
import type { CustomerPrefill, LocationValue } from "@/lib/types";

export function DetailsForm({ details }: { details: CustomerPrefill }) {
  const [state, action] = useActionState(saveMyDetails, {});
  const errors = state.fields ?? {};
  // After a save the page is refreshed with what was saved; after a problem,
  // what was typed comes back.
  const values = state.error ? (state.values ?? {}) : {};
  const form = useRef<HTMLFormElement>(null);

  // After a press that found problems, start at the first one.
  useEffect(() => {
    focusQuietly(form.current?.querySelector<HTMLElement>('[aria-invalid="true"]'));
  }, [state]);

  const location: LocationValue =
    values.locationLabel !== undefined
      ? {
          label: values.locationLabel,
          lat: values.locationLat ? Number(values.locationLat) : undefined,
          lng: values.locationLng ? Number(values.locationLng) : undefined,
        }
      : details.location;

  return (
    <form ref={form} action={action} noValidate className="grid gap-5">
      <Field label="Your name" error={errors.name}>
        <input name="name" autoComplete="name" defaultValue={values.name ?? details.name} className="input" />
      </Field>
      <Field label="Mobile number" hint="Only the business you choose sees it." error={errors.phone}>
        <input
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="For example: 082 123 4567"
          defaultValue={values.phone ?? details.phone}
          className="input"
        />
      </Field>
      <LocationField
        name="location"
        label="Your area"
        hint="Your suburb, so we can find businesses near you."
        optional
        defaultValue={location}
        error={errors.locationLabel}
      />
      <Field label="Street address" hint="Only the business you choose sees it." optional error={errors.address}>
        <input
          name="address"
          autoComplete="street-address"
          placeholder="For example: 14 Belmont Road"
          defaultValue={values.address ?? details.address}
          className="input"
        />
      </Field>
      {/* Next to the button, where the person is looking when it comes back. */}
      <FormMessage error={state.error} ok={state.ok} />
      <SubmitButton className="w-full sm:w-auto sm:justify-self-start" pendingText="Saving…" data-testid="account-save">
        Save my details
      </SubmitButton>
    </form>
  );
}
