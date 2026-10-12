"use client";

import { useState } from "react";
import { LocationInput } from "./location-input";
import type { LocationValue } from "@/lib/types";

// A location picker inside a plain <form>: the label and coordinates are
// sent as hidden fields named <name>Label, <name>Lat and <name>Lng.
export function LocationField({
  name,
  label,
  defaultValue,
  placeholder,
  error,
}: {
  name: string;
  label: string;
  defaultValue?: LocationValue;
  placeholder?: string;
  error?: string;
}) {
  const [value, setValue] = useState<LocationValue>(defaultValue ?? { label: "" });
  return (
    <div>
      {/* The field's own label is for screen readers only. */}
      <span className="label" aria-hidden>
        {label}
      </span>
      <LocationInput id={`${name}-location`} label={label} placeholder={placeholder} value={value} onChange={setValue} />
      <input type="hidden" name={`${name}Label`} value={value.label} />
      <input type="hidden" name={`${name}Lat`} value={value.lat ?? ""} />
      <input type="hidden" name={`${name}Lng`} value={value.lng ?? ""} />
      {error && (
        <p className="mt-1 text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
