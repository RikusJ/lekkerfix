"use client";

import { useState } from "react";
import { dayOptions } from "@/lib/appointments";
import { estimatePartOptions } from "@/lib/jobs";
import { Field } from "./form";

// How far ahead an estimate's days go in the lists.
const ESTIMATE_DAYS = 60;

// When the business expects to do an accepted job: a first day, an
// optional last day (for "sometime between Tuesday and Thursday") and a
// rough time of day. Named start, end and part, which the server reads with
// readEstimateInput(). An estimate, never an appointment.
export function EstimateFields({
  values,
  errors,
}: {
  values: { start?: string; end?: string; part?: string };
  errors: Record<string, string>;
}) {
  // Worked out once, on the client, so "Today" is the viewer's today.
  const [days] = useState(() => dayOptions(new Date(), ESTIMATE_DAYS));
  // A day the form came back with that's not in the list any more (the
  // customer's preferred day has passed, say) still shows.
  const extra = [values.start, values.end]
    .filter((d): d is string => !!d && !days.some((o) => o.value === d))
    .filter((d, i, all) => all.indexOf(d) === i)
    .map((d) => ({ value: d, label: d }));
  const options = [...extra, ...days];

  return (
    // Two across, with the time of day under them, so "Same as the first day"
    // and "Morning (08:00 to 12:00)" are never cut short.
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
      <Field label="First day" error={errors.start}>
        <select name="start" defaultValue={values.start ?? ""} className="input" required>
          <option value="" disabled>
            Choose a day
          </option>
          {options.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Last day" optional error={errors.end}>
        <select name="end" defaultValue={values.end ?? ""} className="input">
          <option value="">Same as the first day</option>
          {options.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Time of day" error={errors.part} className="sm:col-span-2 sm:max-w-[calc(50%-0.75rem)]">
        <select name="part" defaultValue={values.part ?? ""} className="input" required>
          <option value="" disabled>
            Choose one
          </option>
          {estimatePartOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.hours ? `${o.label} (${o.hours})` : o.label}
            </option>
          ))}
        </select>
      </Field>
    </div>
  );
}
