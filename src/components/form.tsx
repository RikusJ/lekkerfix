"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { CheckCircle2, CircleAlert, LoaderCircle } from "lucide-react";

// Building blocks shared by the sign-in, business and admin forms.

export function SubmitButton({
  children,
  pendingText,
  className = "",
  tone = "dark",
  name,
  value,
}: {
  children: ReactNode;
  pendingText?: string;
  className?: string;
  tone?: "dark" | "brand" | "danger" | "plain";
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  const tones = {
    dark: "bg-ink text-white hover:bg-ink/85",
    brand: "bg-brand-500 text-white hover:bg-brand-600",
    danger: "bg-red-600 text-white hover:bg-red-700",
    plain: "bg-white text-ink ring-1 ring-line hover:ring-ink/30",
  };
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 font-semibold transition disabled:cursor-wait disabled:opacity-60 ${tones[tone]} ${className}`}
    >
      {pending && <LoaderCircle className="size-4 animate-spin" />}
      {pending && pendingText ? pendingText : children}
    </button>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
  className = "",
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {hint && <span className="mb-2 block text-sm text-ink-soft">{hint}</span>}
      {children}
      {error && (
        <span className="mt-1 block text-sm text-red-600" role="alert">
          {error}
        </span>
      )}
    </label>
  );
}

// A success or error line under a form's heading or above its button.
export function FormMessage({ error, ok }: { error?: string; ok?: string }) {
  if (!error && !ok) return null;
  return error ? (
    <p role="alert" className="flex items-start gap-2 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-800">
      <CircleAlert className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{error}</span>
    </p>
  ) : (
    <p role="status" className="flex items-start gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
      <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0">{ok}</span>
    </p>
  );
}
