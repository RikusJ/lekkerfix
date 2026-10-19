"use client";

import { Children, cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { CircleAlert } from "lucide-react";
import { Button } from "./ui/button";
import { Notice } from "./ui/notice";
import type { ButtonSize, ButtonVariant } from "./ui/button-styles";

// Building blocks shared by the sign-in, business and admin forms.

// The form's button. Never greyed out: while the form is sending it shows a
// spinner and ignores more presses. tone is the old name for the look:
// dark and brand are both the primary (orange) button now.
export function SubmitButton({
  children,
  pendingText,
  className = "",
  tone = "dark",
  variant,
  size = "lg",
  icon,
  name,
  value,
  "data-testid": testId,
}: {
  children: ReactNode;
  pendingText?: string;
  className?: string;
  tone?: "dark" | "brand" | "danger" | "plain";
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  name?: string;
  value?: string;
  "data-testid"?: string;
}) {
  const { pending } = useFormStatus();
  const fromTone: Record<string, ButtonVariant> = { dark: "primary", brand: "primary", danger: "danger", plain: "secondary" };
  return (
    <Button
      type="submit"
      name={name}
      value={value}
      variant={variant ?? fromTone[tone]}
      size={size}
      icon={icon}
      loading={pending}
      loadingText={pendingText}
      className={className}
      data-testid={testId}
    >
      {children}
    </Button>
  );
}

// A visible label, "(optional)" when it is, a hint under the label, the
// input, and the error under it (with an icon, read out when it appears).
// A plain <input>, <select> or <textarea> child (or a PasswordInput) is
// also told which text describes it and whether it is wrong.
export function Field({
  label,
  hint,
  error,
  optional = false,
  children,
  className = "",
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  const labelId = `${id}-label`;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;

  let control = children;
  const only = Children.count(children) === 1 ? Children.toArray(children)[0] : null;
  if (isValidElement(only)) {
    const child = only as ReactElement<Record<string, unknown>>;
    const describedBy = [child.props["aria-describedby"], hintId, errorId].filter(Boolean).join(" ");
    control = cloneElement(child, {
      "aria-labelledby": child.props["aria-labelledby"] ?? labelId,
      "aria-describedby": describedBy || undefined,
      "aria-invalid": error ? true : child.props["aria-invalid"],
    });
  }

  return (
    <label className={`block ${className}`}>
      <span id={labelId} className="label">
        {label}
        {optional && <span className="font-medium text-ink-soft"> (optional)</span>}
      </span>
      {hint && (
        <span id={hintId} className="hint">
          {hint}
        </span>
      )}
      {control}
      {error && (
        <span id={errorId} className="field-error" role="alert">
          <CircleAlert className="mt-px size-[1.375rem] shrink-0" aria-hidden />
          <span className="min-w-0 [overflow-wrap:anywhere]">{error}</span>
        </span>
      )}
    </label>
  );
}

// A success or error line under a form's heading or above its button.
export function FormMessage({ error, ok }: { error?: string; ok?: string }) {
  if (!error && !ok) return null;
  return error ? (
    <Notice tone="alarm" role="alert">
      {error}
    </Notice>
  ) : (
    <Notice tone="leaf" role="status">
      {ok}
    </Notice>
  );
}
