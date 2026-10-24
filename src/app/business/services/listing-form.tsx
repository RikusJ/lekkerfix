"use client";

import { useActionState, useState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { ServiceSelect } from "@/components/service-select";
import { ButtonLink } from "@/components/ui";
import { isPriceType, priceTypeOptions } from "@/lib/prices";
import type { PriceType, Service } from "@/lib/types";
import { saveListing } from "../actions";
import { CheckRow, ChoiceCards, MoneyInput, useFocusFirstError } from "../ui";
import { durationSuggestions } from "./examples";

const priceLabels: Record<Exclude<PriceType, "quote">, string> = {
  fixed: "Price",
  from: "Starting price",
  hourly: "Price per hour",
};

// Adds a service to the business's price list, or edits one. The server
// checks it when the button is pressed, and the first field to fix gets the
// cursor.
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
  const form = useFocusFirstError(state);
  const errors = state.fields ?? {};
  // React clears a form after its action, so refill it with what was sent.
  const values = state.values ?? initial;
  const [priceType, setPriceType] = useState<PriceType>(isPriceType(initial.priceType) ? initial.priceType : "fixed");

  return (
    <form ref={form} action={action} noValidate className="max-w-2xl space-y-7">
      {id && <input type="hidden" name="id" value={id} />}

      <Field label="Kind of service" hint="Customers find it under this service." error={errors.service}>
        <ServiceSelect name="service" services={services} defaultValue={values.service} required />
      </Field>

      <Field label="Name" hint="Short and clear, the way a customer would say it." error={errors.name}>
        <input
          name="name"
          required
          maxLength={80}
          placeholder={`For example: ${namePlaceholder}`}
          defaultValue={values.name}
          className="input"
        />
      </Field>

      <Field
        label="Description"
        optional
        hint="What's included, what isn't, and anything the customer should have ready."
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
          <MoneyInput name="price" required defaultValue={values.price} placeholder="For example: 450" />
        </Field>
      )}

      <Field label="How long it takes" optional hint="Pick a suggestion or type your own." error={errors.duration}>
        <input
          name="duration"
          maxLength={60}
          list="duration-suggestions"
          placeholder="For example: About 1 hour"
          defaultValue={values.duration}
          className="input sm:max-w-sm"
        />
      </Field>
      <datalist id="duration-suggestions">
        {durationSuggestions.map((d) => (
          <option key={d} value={d} />
        ))}
      </datalist>

      <CheckRow
        name="active"
        label="Show it on my page"
        hint="Untick to hide it for now without deleting it."
        defaultChecked={values.active === "on"}
      />

      <div className="space-y-4">
        <FormMessage error={state.error} />
        <div className="flex flex-wrap items-center gap-3">
          <SubmitButton pendingText="Saving…" className="w-full sm:w-auto">
            {id ? "Save changes" : "Add service"}
          </SubmitButton>
          <ButtonLink href="/business/services" variant="secondary" size="lg" className="w-full sm:w-auto">
            Cancel
          </ButtonLink>
        </div>
      </div>
    </form>
  );
}
