import "server-only";

// Reading fields from a submitted form. Every value arrives as text (or is
// missing), so these trim, cap and convert it.

export function text(form: FormData, name: string, max = 200) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

// Whole numbers only; empty or invalid gives null.
export function int(form: FormData, name: string, { min = 0, max = 10_000_000 } = {}) {
  const raw = text(form, name, 20).replace(/[\s,]/g, "").replace(/^R/i, "");
  if (!raw) return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function num(form: FormData, name: string, limit: number) {
  const raw = text(form, name, 30);
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) && Math.abs(n) <= limit ? n : null;
}

export function checked(form: FormData, name: string) {
  const value = form.get(name);
  return value === "on" || value === "true" || value === "1";
}

// A comma-separated list ("English, Afrikaans, isiXhosa").
export function list(form: FormData, name: string, { max = 12, each = 40 } = {}) {
  return [
    ...new Set(
      text(form, name, max * (each + 2))
        .split(",")
        .map((s) => s.trim().slice(0, each))
        .filter(Boolean),
    ),
  ].slice(0, max);
}

// "Mokoena Plumbing & Sons" -> "mokoena-plumbing-sons"
export function slugify(value: string, max = 60) {
  return (
    value
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, max)
      .replace(/-+$/g, "") || "business"
  );
}

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// What a form shows after it is submitted.
export type FormState = {
  error?: string;
  ok?: string;
  fields?: Record<string, string>; // per-field messages
  values?: Record<string, string>; // what was typed, to fill the form again
};

// Everything typed into a form except secrets, to fill it in again after
// an error (React clears a form once its action finishes).
export function typedValues(form: FormData, except: string[] = ["password", "confirm"]) {
  const values: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value === "string" && !key.startsWith("$ACTION") && !except.includes(key)) values[key] = value.slice(0, 4000);
  }
  return values;
}
