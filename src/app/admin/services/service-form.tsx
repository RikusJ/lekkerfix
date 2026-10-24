"use client";

import { useActionState, useId, useRef, useState, type ReactNode } from "react";
import { Check, CircleAlert } from "lucide-react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { ServiceIcon } from "@/components/service-icon";
import { groups } from "@/lib/data";
import type { AdminService } from "@/lib/server/admin";
import { serviceIcons } from "@/lib/types";
import { saveService } from "../actions";
import { CheckRow, useFocusFirstProblem } from "../forms";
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

// The kit's one selected look (2px orange edge, peach fill), for choices
// that are radio buttons.
const choice =
  "cursor-pointer rounded-input border-[1.5px] border-control bg-white transition hover:border-ink hover:bg-brand-50 has-checked:border-2 has-checked:border-brand-600 has-checked:bg-brand-100 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ink";

// Adds a service (no service given) or edits one. The web address is set
// once, when the service is added. The browser doesn't check the fields:
// the server does, and each problem shows under its field.
export function ServiceForm({ service, nextPosition = 0 }: { service?: AdminService; nextPosition?: number }) {
  const [state, action] = useActionState(saveService, {});
  const form = useRef<HTMLFormElement>(null);
  useFocusFirstProblem(form, state);
  const errors = state.fields ?? {};
  // What was typed, after an error. Otherwise the saved service.
  const v = state.values;
  const [name, setName] = useState(v?.name ?? service?.name ?? "");
  const [slug, setSlug] = useState(v?.slug ?? "");
  const preview = slugPreview(name) || "pool-services";
  const icon = v?.icon ?? service?.icon ?? "hand-helping";
  const booking = v?.booking ?? service?.booking ?? "quote";

  return (
    <form ref={form} action={action} noValidate className="grid gap-6 sm:grid-cols-2">
      {service && <input type="hidden" name="original" value={service.slug} />}
      {state.error && (
        <div className="sm:col-span-2">
          <FormMessage error={state.error} />
        </div>
      )}

      <Field label="Name" hint="What customers search for, like Plumbing or Domestic workers." error={errors.name}>
        <input name="name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className="input" />
      </Field>
      <Field label="One person who does it" hint="Singular, like Plumber or Domestic worker." error={errors.pro}>
        <input name="pro" maxLength={60} defaultValue={v?.pro ?? service?.pro} className="input" />
      </Field>

      {service ? (
        <div className="sm:col-span-2">
          <p className="label">Web address</p>
          <p className="rounded-input bg-sand px-4 py-3 font-bold [overflow-wrap:anywhere]">{service.slug}</p>
          <p className="mt-2 text-ink-soft">This can&apos;t change: businesses and requests point at it.</p>
        </div>
      ) : (
        <Field
          label="Web address"
          optional
          className="sm:col-span-2"
          hint={
            <>
              Used in links, like /request?service={slug || preview}. Leave it empty to use{" "}
              <strong className="font-bold text-ink">{preview}</strong>. It can&apos;t change later.
            </>
          }
          error={errors.slug}
        >
          <input
            name="slug"
            maxLength={60}
            value={slug}
            onChange={(e) => setSlug(e.target.value.toLowerCase())}
            placeholder={`For example: ${preview}`}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="input"
          />
        </Field>
      )}

      <Field label="Group" hint="Where it shows on the home page." error={errors.group}>
        <select name="group" defaultValue={v?.group ?? service?.group ?? ""} className="input">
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
      <Field label="Position" hint="Order within its group. Lower numbers come first." error={errors.position}>
        <input
          name="position"
          type="number"
          inputMode="numeric"
          min={0}
          max={100000}
          step={1}
          defaultValue={v?.position ?? service?.position ?? nextPosition}
          className="input price"
        />
      </Field>

      <ChoiceGroup label="Icon" hint="Shown next to the name everywhere." error={errors.icon} className="sm:col-span-2">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(3.25rem,1fr))] gap-2">
          {serviceIcons.map((key) => (
            <label key={key} title={key} className={`relative grid min-h-13 place-items-center ${choice}`}>
              <input type="radio" name="icon" value={key} defaultChecked={icon === key} className="peer sr-only" />
              <ServiceIcon icon={key} className="size-6" aria-hidden />
              <Check
                className="absolute top-0.5 right-0.5 hidden size-4 text-brand-700 peer-checked:block"
                strokeWidth={3}
                aria-hidden
              />
              <span className="sr-only">{key.replace(/-/g, " ")}</span>
            </label>
          ))}
        </div>
      </ChoiceGroup>

      <Field
        label="Short description"
        optional
        className="sm:col-span-2"
        hint="One line under the name, up to 160 characters."
        error={errors.blurb}
      >
        <input
          name="blurb"
          maxLength={160}
          defaultValue={v?.blurb ?? service?.blurb}
          placeholder="For example: Leaks, blocked drains, geysers, taps and toilets"
          className="input"
        />
      </Field>

      <Field
        label="Search words"
        optional
        className="sm:col-span-2"
        hint="One per line or separated by commas. Add the words people type, including misspellings and local terms (plumer, geezer, maid, char). Search uses them to find this service even when the spelling is off."
        error={errors.keywords}
      >
        <textarea name="keywords" rows={4} defaultValue={v?.keywords ?? service?.keywords.join(", ")} className="input" />
      </Field>

      <ChoiceGroup label="How it's booked" error={errors.booking} className="sm:col-span-2">
        <div className="grid gap-2 lg:grid-cols-3">
          {bookingOptions.map((o) => (
            <label key={o.value} className={`flex items-start gap-3 p-4 ${choice}`}>
              <input
                type="radio"
                name="booking"
                value={o.value}
                defaultChecked={booking === o.value}
                className="mt-1 size-5 shrink-0"
              />
              <span className="min-w-0">
                <span className="block font-bold">{o.label}</span>
                <span className="block text-ink-soft">{o.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </ChoiceGroup>

      <Field
        label="Common problems"
        optional
        className="sm:col-span-2"
        hint={'One per line. Customers pick one when they ask for help. "Something else" is always added as the last one.'}
        error={errors.problems}
      >
        <textarea
          name="problems"
          rows={6}
          defaultValue={v?.problems ?? service?.problems.join("\n")}
          placeholder={"For example:\nBurst or leaking pipe\nBlocked drain or toilet"}
          className="input"
        />
      </Field>

      <div className="space-y-2 sm:col-span-2">
        <CheckRow
          name="emergency"
          label="Emergency call-outs"
          hint="Customers can ask for someone to come out urgently."
          defaultChecked={v ? v.emergency === "on" : (service?.emergency ?? false)}
        />
        <CheckRow
          name="active"
          label="Show on the site"
          hint="Hidden services disappear from search and sign-up. Businesses and requests that use them keep them."
          defaultChecked={v ? v.active === "on" : (service?.active ?? true)}
        />
      </div>

      <div className="space-y-3 sm:col-span-2">
        <FormMessage ok={state.ok} />
        <SubmitButton className="w-full sm:w-auto" pendingText="Saving…">
          {service ? "Save changes" : "Add service"}
        </SubmitButton>
      </div>
    </form>
  );
}

// A labelled group of radio buttons, with its error under it.
function ChoiceGroup({
  label,
  hint,
  error,
  className = "",
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <fieldset
      className={`min-w-0 ${className}`}
      data-invalid={error ? "" : undefined}
      aria-describedby={[hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined}
    >
      <legend className="label">{label}</legend>
      {hint && (
        <p id={`${id}-hint`} className="hint">
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p id={`${id}-error`} className="field-error" role="alert">
          <CircleAlert className="mt-px size-[1.375rem] shrink-0" aria-hidden />
          <span className="min-w-0">{error}</span>
        </p>
      )}
    </fieldset>
  );
}
