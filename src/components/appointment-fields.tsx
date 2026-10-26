"use client";

import { useState } from "react";
import { dayOptions, hourOptions, hoursLabel, timeOptions } from "@/lib/appointments";
import { Field } from "./form";

// The day, start time and (optionally) how long, as three plain selects:
// big, familiar and easy with a keyboard or a screen reader. Named date,
// time and hours, which the server reads with readAppointment().
export function AppointmentFields({
  values,
  errors,
  withHours = false,
  dayLabel = "Day",
  timeLabel = "Start time",
}: {
  values: { date?: string; time?: string; hours?: string };
  errors: Record<string, string>;
  withHours?: boolean;
  dayLabel?: string;
  timeLabel?: string;
}) {
  // Worked out once, on the client, so "Today" is the viewer's today.
  const [days] = useState(() => dayOptions());
  // A day the form came back with that's no longer in the list (a request
  // for a date further ahead) still shows.
  const extra = values.date && !days.some((d) => d.value === values.date) ? [{ value: values.date, label: values.date }] : [];

  return (
    <div className={`grid grid-cols-1 gap-6 ${withHours ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
      <Field label={dayLabel} error={errors.date}>
        <select name="date" defaultValue={values.date ?? ""} className="input" required>
          <option value="" disabled>
            Choose a day
          </option>
          {[...extra, ...days].map((d) => (
            <option key={d.value} value={d.value}>
              {d.label === "Today" || d.label === "Tomorrow" ? `${d.label} (${shortDay(d.value)})` : d.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label={timeLabel} error={errors.time}>
        <select name="time" defaultValue={values.time ?? ""} className="input" required>
          <option value="" disabled>
            Choose a time
          </option>
          {timeOptions.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </Field>
      {withHours && (
        <Field label="How long it takes" optional error={errors.hours}>
          <select name="hours" defaultValue={values.hours ?? ""} className="input">
            <option value="">Not sure</option>
            {hourOptions.map((h) => (
              <option key={h} value={h}>
                {hoursLabel(h)}
              </option>
            ))}
          </select>
        </Field>
      )}
    </div>
  );
}

// "2026-11-06" -> "6 Nov"
function shortDay(day: string) {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const [, m, d] = day.split("-").map(Number);
  return `${d} ${months[m - 1]}`;
}
