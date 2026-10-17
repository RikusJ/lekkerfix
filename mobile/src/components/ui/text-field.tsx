import { useState, type ReactNode, type Ref } from "react";
import { Pressable, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from "react-native";
import { Eye, EyeOff, type LucideIcon } from "lucide-react-native";
import { colors, touchTarget, type as typeScale } from "@/lib/theme";
import { Field, FocusRing, inputBox } from "./field";

export type TextFieldProps = Omit<TextInputProps, "style" | "editable"> & {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  icon?: LucideIcon; // shown inside the box, on the left
  disabled?: boolean;
  ref?: Ref<TextInput>;
  style?: StyleProp<ViewStyle>;
};

// A labelled text box. Pass keyboardType, autoComplete, textContentType,
// multiline and the rest straight through to TextInput. A password box
// (secureTextEntry) gets a Show/Hide button.
export function TextField({
  label,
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
  return (
    <Field label={label} hint={hint} error={error} style={style}>
      <FocusRing focused={focused} error={Boolean(error)}>
        <View style={[inputBox({ focused, error: Boolean(error), disabled }), { flexDirection: "row", alignItems: multiline ? "flex-start" : "center" }]}>
          {Icon ? (
            <View style={{ paddingLeft: 14, paddingTop: multiline ? 14 : 0 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Icon size={20} color={colors.inkSoft} />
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
              typeScale.base,
              {
                flex: 1,
                color: colors.ink,
                paddingHorizontal: Icon ? 10 : 16,
                paddingVertical: 12,
                minHeight: multiline ? 112 : 46,
                // Web: the ring above shows focus instead of the browser outline.
                outlineStyle: "none",
              } as object,
            ]}
          />
          {secureTextEntry ? (
            <Pressable
              onPress={() => setShown((s) => !s)}
              accessibilityRole="button"
              accessibilityLabel={shown ? "Hide password" : "Show password"}
              style={{ width: touchTarget, height: touchTarget, alignItems: "center", justifyContent: "center" }}
            >
              {shown ? <EyeOff size={20} color={colors.inkSoft} /> : <Eye size={20} color={colors.inkSoft} />}
            </Pressable>
          ) : null}
        </View>
      </FocusRing>
    </Field>
  );
}
