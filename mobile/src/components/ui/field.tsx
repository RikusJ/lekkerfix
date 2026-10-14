import type { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { colors, radii } from "@/lib/theme";
import { Text } from "./text";

// A form field's label, hint and error around its input, like the
// website's <Field> (src/components/form.tsx).
export function Field({
  label,
  hint,
  error,
  children,
  style,
}: {
  label?: string;
  hint?: ReactNode;
  error?: string | null;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={style}>
      {label ? (
        <Text size="sm" weight="semibold" style={{ marginBottom: 4 }}>
          {label}
        </Text>
      ) : null}
      {hint ? (
        <Text size="sm" color="inkSoft" style={{ marginBottom: 8 }}>
          {hint}
        </Text>
      ) : null}
      {children}
      <FieldError error={error} />
    </View>
  );
}

export function FieldError({ error }: { error?: string | null }) {
  if (!error) return null;
  return (
    <Text size="sm" color="red600" accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ marginTop: 4 }}>
      {error}
    </Text>
  );
}

// The website's .input: rounded-xl, a line around it, brand-coloured with a
// soft ring while focused, red with an error.
export function inputBox({ focused, error, disabled }: { focused?: boolean; error?: boolean; disabled?: boolean }): ViewStyle {
  return {
    minHeight: 48,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: error ? colors.red600 : focused ? colors.brand500 : colors.line,
    backgroundColor: disabled ? colors.canvas : colors.white,
  };
}

// The focus ring sits outside the box, so the layout doesn't move.
export function FocusRing({ focused, error, children }: { focused: boolean; error?: boolean; children: ReactNode }) {
  return (
    <View
      style={{
        margin: -4,
        borderWidth: 4,
        borderRadius: radii.xl + 4,
        borderColor: focused ? (error ? "rgba(231, 0, 11, 0.12)" : colors.focusRing) : colors.transparent,
      }}
    >
      {children}
    </View>
  );
}
