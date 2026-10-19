import type { AriaAttributes } from "react";
import { groups } from "@/lib/data";
import type { Service } from "@/lib/types";

// A <select> of every service, grouped like the home page. Inside a <Field>
// it is told which label, hint and error describe it.
export function ServiceSelect({
  name,
  services,
  defaultValue,
  required,
  placeholder = "Choose a service",
  id,
  ...aria
}: {
  name: string;
  services: Service[];
  defaultValue?: string;
  required?: boolean;
  placeholder?: string;
  id?: string;
} & Pick<AriaAttributes, "aria-labelledby" | "aria-describedby" | "aria-invalid">) {
  return (
    <select id={id} name={name} required={required} defaultValue={defaultValue ?? ""} className="input" {...aria}>
      <option value="" disabled>
        {placeholder}
      </option>
      {groups.map((g) => {
        const list = services.filter((s) => s.group === g.slug);
        if (!list.length) return null;
        return (
          <optgroup key={g.slug} label={g.name}>
            {list.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.name}
              </option>
            ))}
          </optgroup>
        );
      })}
    </select>
  );
}
