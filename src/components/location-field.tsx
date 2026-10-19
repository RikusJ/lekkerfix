"use client";

import { useState, type ReactNode } from "react";
import { CircleAlert } from "lucide-react";
import { LocationInput } from "./location-input";
import type { LocationValue } from "@/lib/types";

// A location picker inside a plain <form>: the label and coordinates are
// sent as hidden fields named <name>Label, <name>Lat and <name>Lng. Laid
// out like <Field>: label, optional hint, the box, then the error.
export function LocationField({
  name,
  label,
  defaultValue,
  placeholder,
  error,
  hint,
  optional = false,
}: {
  name: string;
  label: string;
  defaultValue?: LocationValue;
  placeholder?: string;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
}) {
  const [value, setValue] = useState<LocationValue>(defaultValue ?? { label: "" });
  const id = `${name}-location`;
  return (
    <div>
      <LocationInput
        id={id}
        label={label}
        showLabel
        optional={optional}
        hint={hint}
        placeholder={placeholder}
        value={value}
        onChange={setValue}
        invalid={Boolean(error)}
        describedBy={error ? `${id}-error` : undefined}
      />
      <input type="hidden" name={`${name}Label`} value={value.label} />
      <input type="hidden" name={`${name}Lat`} value={value.lat ?? ""} />
      <input type="hidden" name={`${name}Lng`} value={value.lng ?? ""} />
      {error && (
        <p id={`${id}-error`} className="field-error" role="alert">
          <CircleAlert className="mt-px size-[1.375rem] shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </div>
  );
}
