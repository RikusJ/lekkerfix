"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { LoaderCircle } from "lucide-react";
import { buttonTones, smallButton } from "./styles";

// Small client pieces shared by the business pages.

// A compact submit button that shows a spinner while its form is sending.
export function ActionButton({
  children,
  icon,
  tone = "plain",
  label,
  disabled,
  autoFocus,
}: {
  children?: ReactNode;
  icon?: ReactNode;
  tone?: keyof typeof buttonTones;
  label?: string;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      aria-label={label}
      title={label}
      autoFocus={autoFocus}
      className={`${smallButton} ${buttonTones[tone]} ${pending ? "cursor-wait" : ""}`}
    >
      {pending ? <LoaderCircle className="animate-spin" /> : icon}
      {children}
    </button>
  );
}

// A button that asks once more before doing something that can't be undone.
export function ConfirmAction({
  action,
  fields,
  label,
  icon,
  question,
  confirmLabel,
}: {
  action: (form: FormData) => Promise<void>;
  fields: Record<string, string>;
  label: string;
  icon?: ReactNode;
  question: string;
  confirmLabel: string;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className={`${smallButton} text-red-700 hover:bg-red-50`}>
        {icon}
        {label}
      </button>
    );
  }
  return (
    <form action={action} className="flex w-full flex-wrap items-center gap-2 rounded-2xl bg-red-50 p-3">
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <p className="w-full text-sm text-red-900 [overflow-wrap:anywhere]">{question}</p>
      <ActionButton tone="danger" autoFocus>
        {confirmLabel}
      </ActionButton>
      <button type="button" onClick={() => setAsking(false)} className={`${smallButton} ${buttonTones.plain}`}>
        Cancel
      </button>
    </form>
  );
}

export type Choice<T extends string> = { value: T; label: string; hint: string };

// Radio buttons drawn as cards, each with a line of explanation.
export function ChoiceCards<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
  error,
}: {
  legend: string;
  name: string;
  options: Choice<T>[];
  value: T;
  onChange: (value: T) => void;
  error?: string;
}) {
  return (
    <fieldset>
      <legend className="label">{legend}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <label
              key={o.value}
              className={`flex cursor-pointer items-start gap-3 rounded-2xl p-4 ring-1 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500 ${
                selected ? "bg-brand-50 ring-brand-500" : "bg-white ring-line hover:ring-ink/30"
              }`}
            >
              {/* Uncontrolled on purpose: React resets a form after its action
                  to each input's default, so the default follows the choice. */}
              <input
                type="radio"
                name={name}
                value={o.value}
                defaultChecked={selected}
                onChange={() => onChange(o.value)}
                className="mt-1 size-4 shrink-0 accent-brand-500"
              />
              <span className="min-w-0">
                <span className="block font-semibold">{o.label}</span>
                <span className="mt-0.5 block text-sm text-ink-soft">{o.hint}</span>
              </span>
            </label>
          );
        })}
      </div>
      {error && (
        <p className="mt-1 text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}

// A whole-Rand amount with the currency in front.
export function MoneyInput({
  name,
  defaultValue,
  required,
  placeholder,
  id,
}: {
  name: string;
  defaultValue?: string;
  required?: boolean;
  placeholder?: string;
  id?: string;
}) {
  return (
    <div className="relative">
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-4 flex items-center font-medium text-ink-soft">
        R
      </span>
      <input
        id={id}
        name={name}
        inputMode="numeric"
        pattern="[0-9 ,]*"
        autoComplete="off"
        required={required}
        placeholder={placeholder}
        defaultValue={defaultValue}
        className="input pl-9"
      />
    </div>
  );
}

// Drops a one-time ?param from the address bar once its message has shown,
// so reloading or refreshing the page doesn't show it again.
export function ForgetParam({ name }: { name: string }) {
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(name)) return;
    url.searchParams.delete(name);
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, [name]);
  return null;
}
