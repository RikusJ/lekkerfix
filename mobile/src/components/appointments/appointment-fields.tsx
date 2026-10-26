// The day, start time and (optionally) how long, as three pick-from-a-list
// fields. The website's src/components/appointment-fields.tsx.
import { useState } from "react";
import { View } from "react-native";
import { dayOptions, hourOptions, hoursLabel, timeOptions } from "@shared/appointments";
import { Select, useLargeText } from "@/components/ui";

export type AppointmentValues = { date: string; time: string; hours: string };

export function AppointmentFields({
  values,
  onChange,
  errors,
  withHours = false,
  dayLabel = "Day",
  timeLabel = "Start time",
}: {
  values: AppointmentValues;
  onChange: (values: AppointmentValues) => void;
  errors: Record<string, string>;
  withHours?: boolean;
  dayLabel?: string;
  timeLabel?: string;
}) {
  const large = useLargeText();
  const [days] = useState(() => dayOptions());
  const set = (key: keyof AppointmentValues) => (value: string) => onChange({ ...values, [key]: value });
  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: large ? "column" : "row", gap: 12 }}>
        <View style={large ? undefined : { flex: 3 }}>
          <Select
            label={dayLabel}
            value={values.date || null}
            options={days.map((d) => ({ value: d.value, label: d.label }))}
            onChange={set("date")}
            placeholder="Choose a day"
            searchable={false}
            error={errors.date}
            testID="appointment-day"
          />
        </View>
        <View style={large ? undefined : { flex: 2 }}>
          <Select
            label={timeLabel}
            value={values.time || null}
            options={timeOptions.map((t) => ({ value: t, label: t }))}
            onChange={set("time")}
            placeholder="Choose"
            searchable={false}
            error={errors.time}
            testID="appointment-time"
          />
        </View>
      </View>
      {withHours ? (
        <Select
          label="How long it takes"
          optional
          value={values.hours || null}
          options={[{ value: "", label: "Not sure" }, ...hourOptions.map((h) => ({ value: String(h), label: hoursLabel(h) }))]}
          onChange={set("hours")}
          placeholder="Not sure"
          searchable={false}
          testID="appointment-hours"
        />
      ) : null}
    </View>
  );
}
