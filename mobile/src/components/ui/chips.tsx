import type { ReactNode } from "react";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { colors, radii, touchTarget } from "@/lib/theme";
import { Field } from "./field";
import { Text } from "./text";

export type ChipOption<V extends string = string> = { value: V; label: string; icon?: ReactNode };

type Common<V extends string> = {
  options: ChipOption<V>[];
  label?: string;
  hint?: ReactNode;
  error?: string | null;
  style?: StyleProp<ViewStyle>;
};

// Pill buttons in a wrapping row, like the website's chips: dark when
// picked. Pick one (value: V | null) or, with `multiple`, several
// (value: V[]). Tapping a picked chip again unpicks it unless `required`.
export function Chips<V extends string = string>(
  props: Common<V> &
    (
      | { multiple?: false; value: V | null | undefined; onChange: (value: V | null) => void; required?: boolean }
      | { multiple: true; value: V[]; onChange: (value: V[]) => void }
    ),
) {
  const picked = (v: V) => (props.multiple ? props.value.includes(v) : props.value === v);

  function toggle(v: V) {
    if (props.multiple) {
      props.onChange(props.value.includes(v) ? props.value.filter((x) => x !== v) : [...props.value, v]);
    } else if (props.value === v) {
      if (!props.required) props.onChange(null);
    } else {
      props.onChange(v);
    }
  }

  return (
    <Field label={props.label} hint={props.hint} error={props.error} style={props.style}>
      <View
        accessibilityRole={props.multiple ? undefined : "radiogroup"}
        accessibilityLabel={props.label}
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
      >
        {props.options.map((o) => (
          <Chip key={o.value} selected={picked(o.value)} onPress={() => toggle(o.value)} icon={o.icon} multiple={props.multiple}>
            {o.label}
          </Chip>
        ))}
      </View>
    </Field>
  );
}

export function Chip({
  selected,
  onPress,
  icon,
  multiple,
  children,
}: {
  selected: boolean;
  onPress: () => void;
  icon?: ReactNode;
  multiple?: boolean;
  children: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={multiple ? "checkbox" : "radio"}
      accessibilityState={multiple ? { checked: selected } : { selected, checked: selected }}
      style={({ pressed }) => ({
        minHeight: touchTarget,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: radii.full,
        borderWidth: 1,
        borderColor: selected ? colors.ink : pressed ? "rgba(18, 24, 38, 0.3)" : colors.line,
        backgroundColor: selected ? colors.ink : colors.white,
      })}
    >
      {icon}
      <Text size="sm" weight="medium" style={{ color: selected ? colors.white : colors.ink }}>
        {children}
      </Text>
    </Pressable>
  );
}

// A bigger option card with a line of detail, like the website's request
// form choices (brand-tinted with a brand ring when picked).
export function Choice({
  selected,
  onPress,
  title,
  detail,
  icon,
  accessibilityRole = "radio",
}: {
  selected: boolean;
  onPress: () => void;
  title: string;
  detail?: string;
  icon?: ReactNode;
  accessibilityRole?: "radio" | "button" | "checkbox";
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={accessibilityRole}
      accessibilityState={{ selected, checked: accessibilityRole === "button" ? undefined : selected }}
      style={({ pressed }) => ({
        minHeight: touchTarget,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 16,
        borderRadius: radii["2xl"],
        borderWidth: selected ? 2 : 1,
        // Keep the text still when the border gets thicker.
        margin: selected ? 0 : 1,
        borderColor: selected ? colors.brand500 : pressed ? "rgba(18, 24, 38, 0.3)" : colors.line,
        backgroundColor: selected ? colors.brand50 : colors.white,
      })}
    >
      {icon}
      <View style={{ flex: 1, gap: 2 }}>
        <Text weight="semibold">{title}</Text>
        {detail ? (
          <Text size="sm" color="inkSoft">
            {detail}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}
