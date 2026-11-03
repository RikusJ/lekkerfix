"use client";

import { useActionState, type ReactNode } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { LocationField } from "@/components/location-field";
import { ServiceSelect } from "@/components/service-select";
import { radiusOptions } from "@/lib/data";
import type { Service } from "@/lib/types";
import { setUpBusiness, updateProfile } from "./actions";
import { CheckRow, useFocusFirstError } from "./ui";

// Every detail of a business: used to set one up and to edit it later. The
// server checks it when the button is pressed (noValidate), and the first
// field to fix gets the cursor.
export function BusinessForm({
  mode,
  services,
  initial,
}: {
  mode: "setup" | "profile";
  services: Service[];
  initial: Record<string, string>;
}) {
  const [state, action] = useActionState(mode === "setup" ? setUpBusiness : updateProfile, {});
  const form = useFocusFirstError(state);
  const errors = state.fields ?? {};
  // React clears a form after its action, so refill it with what was sent.
  const values = state.values ?? initial;
  const radius = Number(values.radiusKm) || 20;
  const radii = radiusOptions.includes(radius) ? radiusOptions : [...radiusOptions, radius].sort((a, b) => a - b);

  return (
    <form ref={form} action={action} noValidate className="max-w-2xl space-y-10">
      <Section title="Your business">
        <Field label="Business name" hint="Or your own name if you work for yourself." error={errors.name}>
          <input
            name="name"
            required
            maxLength={80}
            autoComplete="organization"
            defaultValue={values.name}
            className="input"
          />
        </Field>
        <Field label="Your name" error={errors.contactName}>
          <input
            name="contactName"
            required
            maxLength={80}
            autoComplete="name"
            defaultValue={values.contactName}
            className="input"
          />
        </Field>
        <Field label="Main service" hint="You can add more services later, under Services." error={errors.service}>
          <ServiceSelect name="service" services={services} defaultValue={values.service} required />
        </Field>
        <Field
          label="About your business"
          optional
          hint="A few lines for customers: what you do best, how long you've done it and what they can expect."
          error={errors.bio}
        >
          <textarea name="bio" rows={5} maxLength={2000} defaultValue={values.bio} className="input" />
        </Field>
      </Section>

      <Section title="Where you work">
        <LocationField
          name="base"
          label="Where do you work from?"
          hint="Your suburb. We send you requests from customers near here."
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
        <Field label="How far will you travel?" hint="You get requests inside this distance." error={errors.radiusKm}>
          <select name="radiusKm" defaultValue={String(radius)} className="input sm:max-w-xs">
            {radii.map((km) => (
              <option key={km} value={km}>
                Up to {km} km
              </option>
            ))}
          </select>
        </Field>
        <CheckRow
          name="emergency"
          label="I take emergency jobs"
          hint="Urgent jobs at short notice, like a burst pipe or no power."
          defaultChecked={values.emergency === "on"}
        />
      </Section>

      <Section title="How customers reach you">
        <Field label="Mobile number" hint="Only shown to customers who send you a request." error={errors.phone}>
          <input
            name="phone"
            type="tel"
            required
            maxLength={30}
            autoComplete="tel"
            inputMode="tel"
            placeholder="For example: 082 123 4567"
            defaultValue={values.phone}
            className="input sm:max-w-sm"
          />
        </Field>
        <Field label="Email for customers" optional hint="Only shown to customers who send you a request." error={errors.email}>
          <input
            name="email"
            type="email"
            maxLength={200}
            autoComplete="email"
            defaultValue={values.email}
            className="input"
          />
        </Field>
      </Section>

      <Section
        title="Experience and checks"
        intro="Customers trust businesses that tell them more. We check licences and insurance before we show a badge for them."
      >
        <Field label="Years of experience" optional error={errors.yearsExperience}>
          <input
            name="yearsExperience"
            type="number"
            min={0}
            max={80}
            inputMode="numeric"
            defaultValue={values.yearsExperience}
            className="input tabular-nums sm:max-w-[10rem]"
          />
        </Field>
        {/* Examples go in the hints: as placeholders they get cut off on a phone. */}
        <Field
          label="Languages you speak"
          optional
          hint="Separate them with commas. For example: English, Afrikaans, isiXhosa"
          error={errors.languages}
        >
          <input name="languages" maxLength={500} defaultValue={values.languages} className="input" />
        </Field>
        <Field
          label="Licence or registration"
          optional
          hint="If your trade has one. For example: PIRB registered plumber"
          error={errors.licence}
        >
          <input name="licence" maxLength={120} defaultValue={values.licence} className="input" />
        </Field>
        <Field
          label="Insurance"
          optional
          hint="If you have it. For example: R2 million public liability"
          error={errors.insuredFor}
        >
          <input name="insuredFor" maxLength={120} defaultValue={values.insuredFor} className="input" />
        </Field>
      </Section>

      <div className="space-y-4">
        <FormMessage error={state.error} ok={state.ok} />
        <SubmitButton className="w-full sm:w-auto" pendingText="Saving…">
          {mode === "setup" ? "Create my business" : "Save changes"}
        </SubmitButton>
      </div>
    </form>
  );
}

function Section({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-6">
      <legend className="heading-3">{title}</legend>
      {intro && <p className="-mt-2 text-ink-soft">{intro}</p>}
      {children}
    </fieldset>
  );
}
