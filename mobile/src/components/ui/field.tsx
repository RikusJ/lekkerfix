import type { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { CircleAlert } from "lucide-react-native";
import { colors, radii } from "@/lib/theme";
import { Text } from "./text";

// A form field's label, hint and error around its input, like the
// website's <Field> (src/components/form.tsx). The label is always shown
// above the box (17 bold), the hint under it, the error under the box.
export function Field({
  label,
  optional = false,
  hint,
  error,
  children,
  style,
}: {
  label?: string;
  // Adds "(optional)" after the label.
  optional?: boolean;
  hint?: ReactNode;
  error?: string | null;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={style}>
      {label ? (
        <Text weight="bold" style={{ lineHeight: 24 }}>
          {label}
          {optional ? (
            <Text weight="medium" color="inkSoft" style={{ lineHeight: 24 }}>
              {" (optional)"}
            </Text>
          ) : null}
        </Text>
      ) : null}
      {hint ? (
        typeof hint === "string" ? (
          <Text color="inkSoft" style={{ marginTop: 2, lineHeight: 24 }}>
            {hint}
          </Text>
        ) : (
          <View style={{ marginTop: 2 }}>{hint}</View>
        )
      ) : null}
      <View style={{ marginTop: label || hint ? 8 : 0 }}>{children}</View>
      <FieldError error={error} />
    </View>
  );
}

// What's wrong and what to do, under the box, with an icon: "Please add
// the whole number, like 082 123 4567." Read out as soon as it appears.
export function FieldError({ error }: { error?: string | null }) {
  if (!error) return null;
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "flex-start", gap: 8, marginTop: 8 }}>
      <View style={{ paddingTop: 2 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <CircleAlert size={20} color={colors.danger} strokeWidth={2.25} />
      </View>
      <Text weight="semibold" color="danger" style={{ flex: 1, lineHeight: 24 }}>
        {error}
      </Text>
    </View>
  );
}

// The box of every input: white, a 2dp lineStrong edge, radius 14, 56dp
// tall. Ink edge while focused, red with an error.
export function inputBox({ focused, error, disabled }: { focused?: boolean; error?: boolean; disabled?: boolean }): ViewStyle {
  return {
    minHeight: 56,
    borderRadius: radii.input,
    borderWidth: 2,
    borderColor: error ? colors.danger : focused ? colors.ink : colors.lineStrong,
    backgroundColor: disabled ? colors.canvas : colors.white,
  };
}

// The 3dp ink focus ring, 3dp outside the box. Drawn around the box (a
// transparent ring when not focused), so the layout doesn't move. The ring
// is ink with an error too; `error` stays for the screens that pass it.
export function FocusRing({ focused, children }: { focused: boolean; error?: boolean; children: ReactNode }) {
  return (
    <View
      style={{
        margin: -6,
        padding: 3,
        borderWidth: 3,
        borderRadius: radii.input + 6,
        borderColor: focused ? colors.focusRing : colors.transparent,
      }}
    >
      {children}
    </View>
  );
}
