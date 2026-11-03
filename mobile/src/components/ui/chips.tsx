import type { ReactNode } from "react";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { Check } from "lucide-react-native";
import { colors, radii, touchTarget } from "@/lib/theme";
import { Field } from "./field";
import { focusOutline, useFocusRing } from "./focus";
import { Text } from "./text";

export type ChipOption<V extends string = string> = { value: V; label: string; icon?: ReactNode };

type Common<V extends string> = {
  options: ChipOption<V>[];
  label?: string;
  hint?: ReactNode;
  error?: string | null;
  style?: StyleProp<ViewStyle>;
};

// Choices in a wrapping row (rounded rectangles, never pills, so they
// don't look like buttons). Pick one (value: V | null) or, with
// `multiple`, several (value: V[]). Tapping a picked chip again unpicks it
// unless `required`.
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

// The one selected look, used everywhere: a pale green fill, a 2dp green
// edge and a check.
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
  const { focused, focusProps } = useFocusRing();
  return (
    <Pressable
      onPress={onPress}
      {...focusProps}
      accessibilityRole={multiple ? "checkbox" : "radio"}
      accessibilityState={multiple ? { checked: selected } : { selected, checked: selected }}
      android_ripple={{ color: colors.pressed }}
      style={({ pressed }) => [
        {
          minHeight: touchTarget,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          // The thicker edge when picked takes its space from the padding,
          // so the words don't move.
          paddingLeft: selected ? 12 : 15.5,
          paddingRight: selected ? 16 : 15.5,
          paddingVertical: 8,
          borderRadius: radii.input,
          borderWidth: selected ? 2 : 1.5,
          borderColor: selected ? colors.brand600 : pressed ? colors.ink : colors.lineStrong,
          backgroundColor: selected ? colors.brand100 : pressed ? colors.brand50 : colors.white,
        },
        focusOutline(focused),
      ]}
    >
      {selected ? (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Check size={20} color={colors.brand700} strokeWidth={2.75} />
        </View>
      ) : null}
      {icon}
      <Text weight="semibold" style={{ lineHeight: 22, flexShrink: 1 }}>
        {children}
      </Text>
    </Pressable>
  );
}

// A bigger option card with a line of detail, like the website's request
// form choices. Picked: the same pale green fill, green edge and check as
// a Chip.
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
  const { focused, focusProps } = useFocusRing();
  return (
    <Pressable
      onPress={onPress}
      {...focusProps}
      accessibilityRole={accessibilityRole}
      accessibilityState={{ selected, checked: accessibilityRole === "button" ? undefined : selected }}
      android_ripple={{ color: colors.pressed }}
      style={({ pressed }) => [
        {
          minHeight: touchTarget + 16,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingVertical: 14,
          paddingHorizontal: 16,
          borderRadius: radii.card,
          borderWidth: 2,
          borderColor: selected ? colors.brand600 : pressed ? colors.ink : colors.lineStrong,
          backgroundColor: selected ? colors.brand100 : pressed ? colors.brand50 : colors.white,
        },
        focusOutline(focused),
      ]}
    >
      {icon}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text size="lg" weight="bold">
          {title}
        </Text>
        {detail ? <Text color="inkSoft">{detail}</Text> : null}
      </View>
      {/* A round mark for one-of, a square for several; a plain button
          only shows the check once picked. */}
      {selected || accessibilityRole !== "button" ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            width: 28,
            height: 28,
            borderRadius: accessibilityRole === "checkbox" ? radii.badge : radii.full,
            alignItems: "center",
            justifyContent: "center",
            borderWidth: selected ? 0 : 2,
            borderColor: colors.lineStrong,
            backgroundColor: selected ? colors.brand600 : colors.white,
          }}
        >
          {selected ? <Check size={18} color={colors.white} strokeWidth={3} /> : null}
        </View>
      ) : null}
    </Pressable>
  );
}
