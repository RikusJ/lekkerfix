import { groups } from "@/lib/data";
import type { Service } from "@/lib/types";

// A <select> of every service, grouped like the home page.
export function ServiceSelect({
  name,
  services,
  defaultValue,
  required,
  placeholder = "Choose a service",
}: {
  name: string;
  services: Service[];
  defaultValue?: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <select name={name} required={required} defaultValue={defaultValue ?? ""} className="input">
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
