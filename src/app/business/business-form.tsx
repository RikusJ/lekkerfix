"use client";

import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { LocationField } from "@/components/location-field";
import { ServiceSelect } from "@/components/service-select";
import { radiusOptions } from "@/lib/data";
import type { Service } from "@/lib/types";
import { setUpBusiness, updateProfile } from "./actions";

// Every detail of a business: used to set one up and to edit it later.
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
  const errors = state.fields ?? {};
  // React clears a form after its action, so refill it with what was sent.
  const values = state.values ?? initial;
  const radius = Number(values.radiusKm) || 20;
  const radii = radiusOptions.includes(radius) ? radiusOptions : [...radiusOptions, radius].sort((a, b) => a - b);

  return (
    <form action={action} className="space-y-8">
      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="mb-4 text-lg font-semibold">Your business</legend>
        <Field label="Business name" hint="Or your own name if you work for yourself." error={errors.name}>
          <input
            name="name"
            required
            minLength={2}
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
            minLength={2}
            maxLength={80}
            autoComplete="name"
            defaultValue={values.contactName}
            className="input"
          />
        </Field>
        <Field
          label="Main service"
          hint="You can offer more services under Services."
          className="sm:col-span-2"
          error={errors.service}
        >
          <ServiceSelect name="service" services={services} defaultValue={values.service} required />
        </Field>
        <Field
          label="About your business"
          hint="A few lines for customers: what you do best, how long you've done it and what they can expect."
          className="sm:col-span-2"
          error={errors.bio}
        >
          <textarea name="bio" rows={5} maxLength={2000} defaultValue={values.bio} className="input" />
        </Field>
      </fieldset>

      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="mb-4 text-lg font-semibold">Where you work</legend>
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
        <Field label="How far will you travel?" hint="You get requests inside this distance." error={errors.radiusKm}>
          <select name="radiusKm" defaultValue={String(radius)} className="input">
            {radii.map((km) => (
              <option key={km} value={km}>
                Up to {km} km
              </option>
            ))}
          </select>
        </Field>
        <label className="flex items-start gap-3 self-end rounded-2xl bg-canvas p-4">
          <input
            type="checkbox"
            name="emergency"
            defaultChecked={values.emergency === "on"}
            className="mt-1 size-4 shrink-0 accent-brand-500"
          />
          <span className="min-w-0">
            <span className="block font-semibold">I take emergency call-outs</span>
            <span className="block text-sm text-ink-soft">For urgent jobs like a burst pipe or no power.</span>
          </span>
        </label>
      </fieldset>

      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="mb-4 text-lg font-semibold">How we reach you</legend>
        <Field label="Mobile number" hint="Only shown to customers who book you." error={errors.phone}>
          <input
            name="phone"
            type="tel"
            required
            maxLength={30}
            autoComplete="tel"
            defaultValue={values.phone}
            className="input"
          />
        </Field>
        <Field label="Email for customers" hint="Optional. Only shown to customers who book you." error={errors.email}>
          <input
            name="email"
            type="email"
            maxLength={200}
            autoComplete="email"
            defaultValue={values.email}
            className="input"
          />
        </Field>
      </fieldset>

      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="mb-1 text-lg font-semibold">Experience and checks</legend>
        <p className="text-sm text-ink-soft sm:col-span-2">
          Customers trust businesses that tell them more. We confirm licences and insurance before showing a badge.
        </p>
        <Field label="Years of experience" error={errors.yearsExperience}>
          <input
            name="yearsExperience"
            type="number"
            min={0}
            max={80}
            inputMode="numeric"
            defaultValue={values.yearsExperience}
            className="input"
          />
        </Field>
        <Field label="Languages you speak" hint="Separate them with commas." error={errors.languages}>
          <input
            name="languages"
            maxLength={500}
            placeholder="English, Afrikaans, isiXhosa"
            defaultValue={values.languages}
            className="input"
          />
        </Field>
        <Field label="Licence or registration" hint="If your trade has one." error={errors.licence}>
          <input
            name="licence"
            maxLength={120}
            placeholder="For example: PIRB registered plumber"
            defaultValue={values.licence}
            className="input"
          />
        </Field>
        <Field label="Insurance" hint="If you have it." error={errors.insuredFor}>
          <input
            name="insuredFor"
            maxLength={120}
            placeholder="For example: R2 million public liability"
            defaultValue={values.insuredFor}
            className="input"
          />
        </Field>
      </fieldset>

      <div className="space-y-3">
        <FormMessage error={state.error} ok={state.ok} />
        <SubmitButton tone="brand" className="w-full sm:w-auto" pendingText="Saving…">
          {mode === "setup" ? "Create my business" : "Save changes"}
        </SubmitButton>
      </div>
    </form>
  );
}
