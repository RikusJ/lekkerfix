import { useState, type ReactNode, type Ref } from "react";
import { Pressable, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle, type TextInputInstance } from "react-native";
import { Eye, EyeOff, type LucideIcon } from "lucide-react-native";
import { colors, radii, touchTarget, type as typeScale } from "@/lib/theme";
import { Field, FocusRing, inputBox } from "./field";
import { focusOutline, useFocusRing } from "./focus";
import { Text } from "./text";

export type TextFieldProps = Omit<TextInputProps, "style" | "editable"> & {
  label: string;
  // Adds "(optional)" after the label.
  optional?: boolean;
  hint?: ReactNode;
  error?: string | null;
  icon?: LucideIcon; // shown inside the box, on the left
  disabled?: boolean;
  ref?: Ref<TextInputInstance>;
  style?: StyleProp<ViewStyle>;
};

// A labelled text box, 56dp tall with 18sp text. Pass keyboardType,
// autoComplete, textContentType, multiline and the rest straight through
// to TextInput. Placeholders start with "For example:" and never replace
// the label. A password box (secureTextEntry) gets a "Show" button.
export function TextField({
  label,
  optional,
  hint,
  error,
  icon: Icon,
  disabled = false,
  multiline,
  secureTextEntry,
  onFocus,
  onBlur,
  ref,
  style,
  ...props
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  const toggle = useFocusRing();
  return (
    <Field label={label} optional={optional} hint={hint} error={error} style={style}>
      <FocusRing focused={focused} error={Boolean(error)}>
        <View style={[inputBox({ focused, error: Boolean(error), disabled }), { flexDirection: "row", alignItems: multiline ? "flex-start" : "center" }]}>
          {Icon ? (
            <View style={{ paddingLeft: 14, paddingTop: multiline ? 15 : 0 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Icon size={22} color={colors.inkSoft} />
            </View>
          ) : null}
          <TextInput
            ref={ref}
            {...props}
            accessibilityLabel={props.accessibilityLabel ?? label}
            accessibilityHint={props.accessibilityHint ?? (typeof hint === "string" ? hint : undefined)}
            editable={!disabled}
            multiline={multiline}
            secureTextEntry={secureTextEntry && !shown}
            placeholderTextColor={colors.placeholder}
            cursorColor={colors.brand600}
            selectionColor={colors.brand100}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
            textAlignVertical={multiline ? "top" : "center"}
            style={[
              typeScale.lg,
              {
                flex: 1,
                minWidth: 0,
                color: colors.ink,
                paddingLeft: Icon ? 12 : 16,
                paddingRight: secureTextEntry ? 4 : 16,
                paddingVertical: 14,
                minHeight: multiline ? 120 : 52,
                // Web: the ring above shows focus instead of the browser outline.
                outlineStyle: "none",
              } as object,
            ]}
          />
          {secureTextEntry ? (
            <Pressable
              onPress={() => setShown((s) => !s)}
              {...toggle.focusProps}
              accessibilityRole="button"
              accessibilityLabel={shown ? "Hide password" : "Show password"}
              android_ripple={{ color: colors.pressed }}
              style={({ pressed }) => [
                {
                  minHeight: touchTarget,
                  minWidth: touchTarget,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: 12,
                  marginRight: 2,
                  borderRadius: radii.badge,
                  backgroundColor: pressed ? colors.brand50 : undefined,
                },
                focusOutline(toggle.focused),
              ]}
            >
              {shown ? <EyeOff size={22} color={colors.brand700} /> : <Eye size={22} color={colors.brand700} />}
              <Text weight="bold" color="brand700" style={{ lineHeight: 22 }}>
                {shown ? "Hide" : "Show"}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </FocusRing>
    </Field>
  );
}
