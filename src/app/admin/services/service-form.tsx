"use client";

import { useActionState, useState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { ServiceIcon } from "@/components/service-icon";
import { groups } from "@/lib/data";
import type { AdminService } from "@/lib/server/admin";
import { serviceIcons } from "@/lib/types";
import { saveService } from "../actions";
import { bookingOptions } from "./options";

// The same steps as the server's slugify, to preview the web address.
function slugPreview(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

const choice =
  "cursor-pointer rounded-2xl bg-white ring-1 ring-line transition hover:ring-ink/30 has-checked:bg-brand-50 has-checked:ring-2 has-checked:ring-brand-500 has-focus-visible:ring-2 has-focus-visible:ring-brand-500";

// Adds a service (no service given) or edits one. The web address is set
// once, when the service is added.
export function ServiceForm({ service, nextPosition = 0 }: { service?: AdminService; nextPosition?: number }) {
  const [state, action] = useActionState(saveService, {});
  const errors = state.fields ?? {};
  // What was typed, after an error. Otherwise the saved service.
  const v = state.values;
  const [name, setName] = useState(v?.name ?? service?.name ?? "");
  const [slug, setSlug] = useState(v?.slug ?? "");
  const preview = slugPreview(name) || "pool-services";
  const icon = v?.icon ?? service?.icon ?? "hand-helping";
  const booking = v?.booking ?? service?.booking ?? "quote";

  return (
    <form action={action} className="grid gap-5 sm:grid-cols-2">
      {service && <input type="hidden" name="original" value={service.slug} />}
      {state.error && (
        <div className="sm:col-span-2">
          <FormMessage error={state.error} />
        </div>
      )}

      <Field label="Name" hint="What customers search for, like Plumbing or Domestic workers." error={errors.name}>
        <input
          name="name"
          required
          minLength={2}
          maxLength={60}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="input"
        />
      </Field>
      <Field label="One person who does it" hint="Singular, like Plumber or Domestic worker." error={errors.pro}>
        <input
          name="pro"
          required
          minLength={2}
          maxLength={60}
          defaultValue={v?.pro ?? service?.pro}
          className="input"
        />
      </Field>

      {service ? (
        <div className="sm:col-span-2">
          <span className="label">Web address</span>
          <p className="rounded-xl bg-canvas px-4 py-3 font-mono text-sm [overflow-wrap:anywhere]">{service.slug}</p>
          <p className="mt-1 text-sm text-ink-soft">
            This can&apos;t change: businesses and requests point at it.
          </p>
        </div>
      ) : (
        <Field
          label="Web address"
          className="sm:col-span-2"
          hint={
            <>
              Used in links, like /request?service={slug || preview}. Leave it empty to use{" "}
              <strong className="font-medium text-ink">{preview}</strong>. It can&apos;t change later.
            </>
          }
          error={errors.slug}
        >
          <input
            name="slug"
            maxLength={60}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            value={slug}
            onChange={(e) => setSlug(e.target.value.toLowerCase())}
            placeholder={preview}
            autoCapitalize="none"
            spellCheck={false}
            className="input font-mono"
          />
        </Field>
      )}

      <Field label="Group" hint="Where it shows on the home page." error={errors.group}>
        <select name="group" required defaultValue={v?.group ?? service?.group ?? ""} className="input">
          <option value="" disabled>
            Choose a group
          </option>
          {groups.map((g) => (
            <option key={g.slug} value={g.slug}>
              {g.name}
            </option>
          ))}
        </select>
      </Field>
      <Field
        label="Position"
        hint="Order within its group. Lower numbers come first."
        error={errors.position}
      >
        <input
          name="position"
          type="number"
          inputMode="numeric"
          min={0}
          max={100000}
          step={1}
          defaultValue={v?.position ?? service?.position ?? nextPosition}
          className="input"
        />
      </Field>

      <fieldset className="min-w-0 sm:col-span-2">
        <legend className="label">Icon</legend>
        <div className="grid grid-cols-6 gap-2 sm:grid-cols-9 lg:grid-cols-11">
          {serviceIcons.map((key) => (
            <label key={key} title={key} className={`grid aspect-square place-items-center rounded-xl ${choice}`}>
              <input type="radio" name="icon" value={key} defaultChecked={icon === key} required className="sr-only" />
              <ServiceIcon icon={key} className="size-5" aria-hidden />
              <span className="sr-only">{key}</span>
            </label>
          ))}
        </div>
        {errors.icon && <p className="mt-1 text-sm text-red-600">{errors.icon}</p>}
      </fieldset>

      <Field
        label="Short description"
        className="sm:col-span-2"
        hint="One line under the name, up to 160 characters."
        error={errors.blurb}
      >
        <input
          name="blurb"
          maxLength={160}
          defaultValue={v?.blurb ?? service?.blurb}
          placeholder="Leaks, blocked drains, geysers, taps and toilets"
          className="input"
        />
      </Field>

      <Field
        label="Search words"
        className="sm:col-span-2"
        hint="One per line or separated by commas. Add the words people type, including misspellings and local terms (plumer, geezer, maid, char). Search uses them to find this service even when the spelling is off."
        error={errors.keywords}
      >
        <textarea
          name="keywords"
          rows={4}
          defaultValue={v?.keywords ?? service?.keywords.join(", ")}
          className="input"
        />
      </Field>

      <fieldset className="min-w-0 sm:col-span-2">
        <legend className="label">How it&apos;s booked</legend>
        <div className="grid gap-2 lg:grid-cols-3">
          {bookingOptions.map((o) => (
            <label key={o.value} className={`flex items-start gap-3 p-4 ${choice}`}>
              <input
                type="radio"
                name="booking"
                value={o.value}
                defaultChecked={booking === o.value}
                required
                className="mt-1 size-4 shrink-0 accent-brand-600"
              />
              <span className="min-w-0">
                <span className="block font-semibold">{o.label}</span>
                <span className="block text-sm text-ink-soft">{o.hint}</span>
              </span>
            </label>
          ))}
        </div>
        {errors.booking && <p className="mt-1 text-sm text-red-600">{errors.booking}</p>}
      </fieldset>

      <Field
        label="Common problems"
        className="sm:col-span-2"
        hint={'One per line. Customers pick one when they ask for help. "Something else" is always added as the last one.'}
        error={errors.problems}
      >
        <textarea
          name="problems"
          rows={6}
          defaultValue={v?.problems ?? service?.problems.join("\n")}
          placeholder={"Burst or leaking pipe\nBlocked drain or toilet"}
          className="input"
        />
      </Field>

      <div className="space-y-2 sm:col-span-2">
        <Checkbox
          name="emergency"
          label="Emergency call-outs"
          hint="Customers can ask for someone to come out urgently."
          defaultChecked={v ? v.emergency === "on" : (service?.emergency ?? false)}
        />
        <Checkbox
          name="active"
          label="Show on the site"
          hint="Hidden services disappear from search and sign-up. Businesses and requests that use them keep them."
          defaultChecked={v ? v.active === "on" : (service?.active ?? true)}
        />
      </div>

      <div className="space-y-3 sm:col-span-2">
        <FormMessage ok={state.ok} />
        <SubmitButton tone="brand" className="w-full sm:w-auto" pendingText="Saving…">
          {service ? "Save changes" : "Add service"}
        </SubmitButton>
      </div>
    </form>
  );
}

function Checkbox({
  name,
  label,
  hint,
  defaultChecked,
}: {
  name: string;
  label: string;
  hint: string;
  defaultChecked: boolean;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl p-2 hover:bg-canvas">
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        className="mt-0.5 size-5 shrink-0 accent-brand-600"
      />
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-sm text-ink-soft">{hint}</span>
      </span>
    </label>
  );
}
