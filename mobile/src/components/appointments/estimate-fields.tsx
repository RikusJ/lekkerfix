// When the business expects to do an accepted job: a first day, an
// optional last day and a rough time of day. An estimate, never an
// appointment. The website's src/components/estimate-fields.tsx.
import { useState } from "react";
import { View } from "react-native";
import { dayOptions } from "@shared/appointments";
import { estimatePartOptions } from "@shared/jobs";
import { Select, useLargeText } from "@/components/ui";

export type EstimateValues = { start: string; end: string; part: string };

// How far ahead an estimate's days go in the lists.
const ESTIMATE_DAYS = 60;

export function EstimateFields({
  values,
  onChange,
  errors,
}: {
  values: EstimateValues;
  onChange: (values: EstimateValues) => void;
  errors: Record<string, string>;
}) {
  const large = useLargeText();
  const [days] = useState(() => dayOptions(new Date(), ESTIMATE_DAYS));
  // A day the form started with that's not in the list any more still shows.
  const extra = [values.start, values.end]
    .filter((d, i, all) => d && all.indexOf(d) === i && !days.some((o) => o.value === d))
    .map((d) => ({ value: d, label: d }));
  const options = [...extra, ...days].map((d) => ({ value: d.value, label: d.label }));
  const set = (key: keyof EstimateValues) => (value: string) => onChange({ ...values, [key]: value });
  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: large ? "column" : "row", gap: 12 }}>
        <View style={large ? undefined : { flex: 1 }}>
          <Select
            label="First day"
            value={values.start || null}
            options={options}
            onChange={set("start")}
            placeholder="Choose a day"
            searchable={false}
            error={errors.start}
            testID="estimate-start"
          />
        </View>
        <View style={large ? undefined : { flex: 1 }}>
          <Select
            label="Last day"
            optional
            value={values.end || null}
            options={[{ value: "", label: "Same as the first day" }, ...options]}
            onChange={set("end")}
            placeholder="Same day"
            searchable={false}
            error={errors.end}
            testID="estimate-end"
          />
        </View>
      </View>
      <Select
        label="Time of day"
        value={values.part || null}
        options={estimatePartOptions.map((o) => ({ value: o.value, label: o.hours ? `${o.label} (${o.hours})` : o.label }))}
        onChange={set("part")}
        placeholder="Choose one"
        searchable={false}
        error={errors.part}
        testID="estimate-part"
      />
    </View>
  );
}
