"use client";

import { useId, useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";

// A password box with a labelled "Show" button inside it. Takes the same
// props as an <input>; put it inside a <Field> like any other input.
export function PasswordInput({ id, className = "", ...props }: Omit<ComponentProps<"input">, "type">) {
  const autoId = useId();
  const inputId = id ?? `password${autoId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [shown, setShown] = useState(false);
  return (
    <span className="relative block">
      <input id={inputId} type={shown ? "text" : "password"} className={`input pr-28 ${className}`} {...props} />
      <button
        type="button"
        aria-controls={inputId}
        aria-label={shown ? "Hide password" : "Show password"}
        onClick={() => setShown((s) => !s)}
        className="absolute right-1.5 top-1/2 inline-flex min-h-11 -translate-y-1/2 items-center gap-1.5 rounded-[10px] px-3 text-[1.0625rem] font-semibold text-ink transition hover:bg-brand-50 [&_svg]:size-5"
      >
        {shown ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
        {shown ? "Hide" : "Show"}
      </button>
    </span>
  );
}
