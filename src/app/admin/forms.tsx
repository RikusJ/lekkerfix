"use client";

import { useActionState, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { LoaderCircle } from "lucide-react";
import { Field, FormMessage } from "@/components/form";
import type { FormState } from "@/lib/server/form";
import type { BusinessChecks, BusinessStatus } from "@/lib/types";
import {
  saveBusinessChecks,
  saveBusinessNote,
  saveBusinessSlug,
  setBusinessStatus,
} from "./actions";

type Action = (state: FormState, form: FormData) => Promise<FormState>;

const tones = {
  dark: "bg-ink text-white hover:bg-ink/85",
  brand: "bg-brand-500 text-white hover:bg-brand-600",
  plain: "bg-white text-ink ring-1 ring-line hover:ring-ink/30",
  danger: "bg-red-600 text-white hover:bg-red-700",
  "danger-plain": "bg-white text-red-700 ring-1 ring-red-200 hover:bg-red-50",
};

export type Tone = keyof typeof tones;

// A smaller submit button for actions inside lists and side panels. With a
// name and value, only the button that was pressed shows the spinner.
export function SmallButton({
  children,
  tone = "plain",
  name,
  value,
  pendingText,
  className = "",
}: {
  children: ReactNode;
  tone?: Tone;
  name?: string;
  value?: string;
  pendingText?: string;
  className?: string;
}) {
  const { pending, data } = useFormStatus();
  const pressed = pending && (!name || data?.get(name) === value);
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      className={`inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition disabled:cursor-wait disabled:opacity-60 [&_svg]:size-4 ${tones[tone]} ${className}`}
    >
      {pressed && <LoaderCircle className="animate-spin" />}
      {pressed && pendingText ? pendingText : children}
    </button>
  );
}

// A form for one quick action (a button and some hidden fields), with its
// result shown underneath.
export function ActionForm({
  action,
  children,
  className = "",
}: {
  action: Action;
  children: ReactNode;
  className?: string;
}) {
  const [state, formAction] = useActionState(action, {});
  return (
    <form action={formAction} className={className}>
      {children}
      {(state.error || state.ok) && (
        <div className="mt-2 basis-full">
          <FormMessage error={state.error} ok={state.ok} />
        </div>
      )}
    </form>
  );
}

// Destructive actions ask once more before they run.
export function ConfirmForm({
  action,
  fields,
  label,
  confirmLabel,
  warning,
  pendingText,
}: {
  action: Action;
  fields: Record<string, string>;
  label: string;
  confirmLabel: string;
  warning: ReactNode;
  pendingText?: string;
}) {
  const [state, formAction] = useActionState(action, {});
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-semibold transition ${tones["danger-plain"]}`}
        >
          {label}
        </button>
        {state.error && (
          <div className="mt-2">
            <FormMessage error={state.error} />
          </div>
        )}
      </div>
    );
  }
  return (
    <form action={formAction} className="space-y-3 rounded-2xl bg-red-50 p-4 text-sm text-red-900">
      <div>{warning}</div>
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <FormMessage error={state.error} />
      <div className="flex flex-wrap gap-2">
        <SmallButton tone="danger" pendingText={pendingText}>
          {confirmLabel}
        </SmallButton>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-full px-4 py-2 text-sm font-semibold text-ink-soft hover:text-ink"
        >
          No, keep it
        </button>
      </div>
    </form>
  );
}

// --- Business panels ------------------------------------------------------------

const statusChoices: { value: BusinessStatus; label: string; tone: Tone }[] = [
  { value: "approved", label: "Approve", tone: "brand" },
  { value: "pending", label: "Move back to waiting", tone: "plain" },
  { value: "suspended", label: "Suspend", tone: "danger-plain" },
];

export function StatusForm({ id, status }: { id: string; status: BusinessStatus }) {
  const [state, action] = useActionState(setBusinessStatus, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap gap-2">
        {statusChoices
          .filter((c) => c.value !== status)
          .map((c) => (
            <SmallButton key={c.value} tone={c.tone} name="status" value={c.value}>
              {c.label}
            </SmallButton>
          ))}
      </div>
      <FormMessage error={state.error} ok={state.ok} />
    </form>
  );
}

const checkLabels: { name: string; key: keyof BusinessChecks; label: string; hint: string }[] = [
  { name: "id_checked", key: "id", label: "ID checked", hint: "Their ID matches the person who signed up." },
  { name: "background_checked", key: "background", label: "Background checked", hint: "Criminal record check is clear." },
  { name: "licence_checked", key: "licence", label: "Licence checked", hint: "Trade registration or licence is valid." },
  { name: "insurance_checked", key: "insurance", label: "Insurance checked", hint: "Public liability cover is in place." },
];

export function ChecksForm({ id, checks }: { id: string; checks: BusinessChecks }) {
  const [state, action] = useActionState(saveBusinessChecks, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <ul className="space-y-2">
        {checkLabels.map((c) => (
          <li key={c.name}>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl p-2 hover:bg-canvas">
              <input
                type="checkbox"
                name={c.name}
                defaultChecked={checks[c.key]}
                className="mt-0.5 size-5 shrink-0 accent-brand-600"
              />
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{c.label}</span>
                <span className="block text-sm text-ink-soft">{c.hint}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <p className="text-xs text-ink-soft">Ticked checks show as badges on their public page.</p>
      <FormMessage error={state.error} ok={state.ok} />
      <SmallButton tone="dark">Save checks</SmallButton>
    </form>
  );
}

export function NoteForm({ id, note }: { id: string; note: string }) {
  const [state, action] = useActionState(saveBusinessNote, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <Field label="Note to the business" hint="They see this on their dashboard. Leave it empty to remove it.">
        <textarea
          name="note"
          rows={4}
          maxLength={2000}
          defaultValue={state.values?.note ?? note}
          placeholder="For example: please upload a copy of your plumbing registration."
          className="input"
        />
      </Field>
      <FormMessage error={state.error} ok={state.ok} />
      <SmallButton tone="dark">Save note</SmallButton>
    </form>
  );
}

export function SlugForm({ id, slug }: { id: string; slug: string }) {
  const [state, action] = useActionState(saveBusinessSlug, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <Field
        label="Web address"
        hint="Old links to their page stop working when this changes."
        error={state.fields?.slug}
      >
        <div className="flex items-center rounded-xl border border-line bg-white focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/15">
          <span className="shrink-0 pl-4 text-sm text-ink-soft">/pros/</span>
          <input
            name="slug"
            required
            maxLength={80}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            defaultValue={state.values?.slug ?? slug}
            autoCapitalize="none"
            spellCheck={false}
            className="w-full min-w-0 rounded-xl bg-transparent py-3 pr-4 pl-1 text-base outline-none"
          />
        </div>
      </Field>
      <FormMessage error={state.fields?.slug ? undefined : state.error} ok={state.ok} />
      <SmallButton tone="dark">Save address</SmallButton>
    </form>
  );
}
