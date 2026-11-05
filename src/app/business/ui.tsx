"use client";

import { useEffect, useId, useRef, useState, type AriaAttributes, type ReactNode } from "react";
import { CircleAlert } from "lucide-react";
import { focusQuietly } from "@/components/combobox";
import { SubmitButton } from "@/components/form";
import { Button, type ButtonVariant } from "@/components/ui";
import type { FormState } from "@/lib/server/form";

// Small client pieces shared by the business pages. Buttons, fields and
// notices come from the kit (@/components/ui, @/components/form).

// After a form comes back with field errors, scrolls the first wrong field
// into view and puts the cursor in it. Fields mark themselves with
// aria-invalid (Field, LocationField) or data-invalid (ChoiceCards).
export function useFocusFirstError(state: FormState) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state.fields || !Object.keys(state.fields).length) return;
    const first = form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid]');
    if (!first) return;
    first.scrollIntoView({ block: "center" });
    // Quietly: a suburb box's suggestions would cover its message.
    focusQuietly(first, { preventScroll: true });
  }, [state]);
  return form;
}

// A button that asks once more before doing something that matters: the
// question, then a confirm button and a way back. tone="alarm" for things
// that can't be undone (delete, withdraw), "sand" for the rest.
export function ConfirmAction({
  action,
  fields,
  label,
  question,
  detail,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "alarm",
  variant = "secondary",
  icon,
}: {
  action: (form: FormData) => Promise<void>;
  fields: Record<string, string>;
  label: ReactNode;
  question: string;
  detail?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "alarm" | "sand";
  variant?: ButtonVariant;
  icon?: ReactNode;
}) {
  const [asking, setAsking] = useState(false);
  const opened = useRef(false);
  const box = useRef<HTMLDivElement>(null);
  const questionId = useId();

  // Into the question when it opens, back to the button when it closes.
  useEffect(() => {
    if (asking) {
      opened.current = true;
      box.current?.querySelector<HTMLElement>('button[type="submit"]')?.focus();
    } else if (opened.current) {
      box.current?.querySelector<HTMLElement>("button")?.focus();
    }
  }, [asking]);

  return (
    <div ref={box} className={asking ? "w-full" : undefined}>
      {asking ? (
        <form
          action={action}
          role="group"
          aria-labelledby={questionId}
          className={`rounded-input p-4 sm:p-5 ${tone === "alarm" ? "bg-alarm-tint text-alarm-ink" : "bg-sand text-ink"}`}
        >
          {Object.entries(fields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <p id={questionId} className="font-bold [overflow-wrap:anywhere]">
            {question}
          </p>
          {detail && <p className="mt-1 [overflow-wrap:anywhere]">{detail}</p>}
          <div className="mt-4 flex flex-wrap gap-3">
            <SubmitButton variant={tone === "alarm" ? "danger" : "primary"} size="md" pendingText="Saving…">
              {confirmLabel}
            </SubmitButton>
            <Button variant="secondary" onClick={() => setAsking(false)}>
              {cancelLabel}
            </Button>
          </div>
        </form>
      ) : (
        <Button variant={variant} icon={icon} onClick={() => setAsking(true)}>
          {label}
        </Button>
      )}
    </div>
  );
}

export type Choice<T extends string> = { value: T; label: string; hint: string };

// Radio buttons drawn as cards, each with a line of explanation. The chosen
// card gets the kit's one selected style (green edge, pale green fill) as well
// as its filled radio dot.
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
  const errorId = useId();
  return (
    <fieldset aria-describedby={error ? errorId : undefined}>
      <legend className="label">{legend}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((o) => (
          <label
            key={o.value}
            className="flex min-h-14 cursor-pointer items-start gap-3 rounded-input border-2 border-control bg-white p-4 transition hover:border-brand-600 hover:bg-brand-50 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50"
          >
            {/* Uncontrolled on purpose: React resets a form after its action
                to each input's default, so the default follows the choice. */}
            <input
              type="radio"
              name={name}
              value={o.value}
              defaultChecked={o.value === value}
              onChange={() => onChange(o.value)}
              data-invalid={error ? "" : undefined}
              className="mt-0.5 size-6 shrink-0 cursor-pointer accent-brand-600"
            />
            <span className="min-w-0">
              <span className="block font-bold">{o.label}</span>
              <span className="mt-0.5 block text-ink-soft">{o.hint}</span>
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p id={errorId} className="field-error" role="alert">
          <CircleAlert className="mt-px size-[1.375rem] shrink-0" aria-hidden />
          <span className="min-w-0">{error}</span>
        </p>
      )}
    </fieldset>
  );
}

// A tick box drawn as a row with a line of explanation.
export function CheckRow({
  name,
  label,
  hint,
  defaultChecked,
}: {
  name: string;
  label: string;
  hint?: string;
  defaultChecked?: boolean;
}) {
  return (
    <label className="flex min-h-14 cursor-pointer items-start gap-3 rounded-input border-2 border-control bg-white p-4 transition hover:border-brand-600 hover:bg-brand-50 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        className="mt-0.5 size-6 shrink-0 cursor-pointer accent-brand-600"
      />
      <span className="min-w-0">
        <span className="block font-bold">{label}</span>
        {hint && <span className="mt-0.5 block text-ink-soft">{hint}</span>}
      </span>
    </label>
  );
}

// A whole-Rand amount with the currency in front, in figures that line up.
// Inside a <Field> it is told which label, hint and error describe it.
export function MoneyInput({
  name,
  defaultValue,
  required,
  placeholder,
  id,
  ...aria
}: {
  name: string;
  defaultValue?: string;
  required?: boolean;
  placeholder?: string;
  id?: string;
} & Pick<AriaAttributes, "aria-labelledby" | "aria-describedby" | "aria-invalid">) {
  return (
    <div className="relative max-w-xs">
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-4 flex items-center font-bold text-ink-soft">
        R
      </span>
      <input
        id={id}
        name={name}
        inputMode="numeric"
        autoComplete="off"
        required={required}
        placeholder={placeholder}
        defaultValue={defaultValue}
        className="input price pl-10"
        {...aria}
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
