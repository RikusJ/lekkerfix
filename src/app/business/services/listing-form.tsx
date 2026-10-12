"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { ServiceSelect } from "@/components/service-select";
import { isPriceType, priceTypeOptions } from "@/lib/prices";
import type { PriceType, Service } from "@/lib/types";
import { saveListing } from "../actions";
import { ChoiceCards, MoneyInput } from "../ui";
import { durationSuggestions } from "./examples";

const priceLabels: Record<Exclude<PriceType, "quote">, string> = {
  fixed: "Price",
  from: "Starting price",
  hourly: "Price per hour",
};

// Adds a service to the business's price list, or edits one.
export function ListingForm({
  id,
  services,
  initial,
  namePlaceholder,
}: {
  id?: string;
  services: Service[];
  initial: Record<string, string>;
  namePlaceholder: string;
}) {
  const [state, action] = useActionState(saveListing, {});
  const errors = state.fields ?? {};
  // React clears a form after its action, so refill it with what was sent.
  const values = state.values ?? initial;
  const [priceType, setPriceType] = useState<PriceType>(isPriceType(initial.priceType) ? initial.priceType : "fixed");

  return (
    <form action={action} className="space-y-6">
      {id && <input type="hidden" name="id" value={id} />}

      <Field label="Kind of service" error={errors.service}>
        <ServiceSelect name="service" services={services} defaultValue={values.service} required />
      </Field>

      <Field label="Name" hint="Short and clear, the way a customer would say it." error={errors.name}>
        <input
          name="name"
          required
          minLength={2}
          maxLength={80}
          placeholder={`For example: ${namePlaceholder}`}
          defaultValue={values.name}
          className="input"
        />
      </Field>

      <Field
        label="Description"
        hint="Optional. What's included, what isn't, and anything the customer should have ready."
        error={errors.description}
      >
        <textarea name="description" rows={4} maxLength={600} defaultValue={values.description} className="input" />
      </Field>

      <ChoiceCards
        legend="How do you charge for it?"
        name="priceType"
        options={priceTypeOptions}
        value={priceType}
        onChange={setPriceType}
        error={errors.priceType}
      />

      {priceType !== "quote" && (
        <Field label={priceLabels[priceType]} hint="In Rand, whole numbers only." error={errors.price}>
          <MoneyInput name="price" required defaultValue={values.price} placeholder="450" />
        </Field>
      )}

      <Field
        label="How long it takes"
        hint="Optional. Pick a suggestion or type your own."
        error={errors.duration}
      >
        <input
          name="duration"
          maxLength={60}
          list="duration-suggestions"
          placeholder="About 1 hour"
          defaultValue={values.duration}
          className="input"
        />
        <datalist id="duration-suggestions">
          {durationSuggestions.map((d) => (
            <option key={d} value={d} />
          ))}
        </datalist>
      </Field>

      <label className="flex items-start gap-3 rounded-2xl bg-canvas p-4">
        <input
          type="checkbox"
          name="active"
          defaultChecked={values.active === "on"}
          className="mt-1 size-4 shrink-0 accent-brand-500"
        />
        <span className="min-w-0">
          <span className="block font-semibold">Show it on my page</span>
          <span className="block text-sm text-ink-soft">Untick to hide it for now without deleting it.</span>
        </span>
      </label>

      <div className="space-y-3">
        <FormMessage error={state.error} />
        <div className="flex flex-wrap items-center gap-3">
          <SubmitButton tone="brand" pendingText="Saving…">
            {id ? "Save changes" : "Add service"}
          </SubmitButton>
          <Link href="/business/services" className="rounded-full px-5 py-3 font-semibold text-ink-soft hover:text-ink">
            Cancel
          </Link>
        </div>
      </div>
    </form>
  );
}
