import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { ActivityIndicator, Keyboard, Pressable, TextInput, View, type ReturnKeyTypeOptions, type StyleProp, type ViewStyle, type TextInputInstance } from "react-native";
import { X } from "lucide-react-native";
import { colors, radii, shadows, touchTarget, type as typeScale } from "@/lib/theme";
import { Field, FocusRing, inputBox } from "./field";
import { focusOutline, useFocusRing } from "./focus";
import { Text } from "./text";

export type SuggestOption = {
  key: string; // unique across all sections
  label: string;
  detail?: string;
  icon?: ReactNode;
};

export type SuggestSection = {
  key: string;
  heading?: string;
  options: SuggestOption[];
};

// A text box with suggestions listed under it while it has focus, like
// the website's combobox (src/components/combobox.tsx). The parent owns
// the text and decides what to suggest. Used by LocationField and
// ServiceSearchField.
export function SuggestInput({
  label,
  hideLabel = false,
  optional = false,
  value,
  onChangeText,
  sections,
  onPick,
  onSubmit,
  onFocus,
  onBlur,
  note,
  status,
  hint,
  error,
  icon,
  busy = false,
  placeholder,
  autoFocus,
  returnKeyType,
  inputRef,
  testID,
  style,
}: {
  label: string;
  // The label is still read out by screen readers.
  hideLabel?: boolean;
  // Adds "(optional)" after the label.
  optional?: boolean;
  value: string;
  onChangeText: (text: string) => void;
  sections: SuggestSection[];
  onPick: (key: string) => void;
  // The keyboard's search/done key.
  onSubmit?: () => void;
  onFocus?: () => void;
  // picked: focus left because a suggestion was tapped.
  onBlur?: (picked: boolean) => void;
  note?: ReactNode; // shown above the suggestions
  status?: ReactNode; // a small line under the box
  hint?: ReactNode;
  error?: string | null;
  icon?: ReactNode;
  busy?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  returnKeyType?: ReturnKeyTypeOptions;
  inputRef?: Ref<TextInputInstance>;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const [focused, setFocused] = useState(false);
  const clear = useFocusRing();
  const input = useRef<TextInputInstance | null>(null);
  // A suggestion is being pressed or was just picked: the box losing focus
  // then mustn't close the list or count as leaving it (the web blurs
  // before the press lands).
  const picking = useRef<"no" | "pressing" | "picked">("no");
  // Losing focus closes the list a moment later, so a press that has just
  // begun (the web starts presses a little after the box blurs) can land.
  const closing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(closing.current), []);

  const options = sections.flatMap((s) => s.options);
  const open = focused && (options.length > 0 || Boolean(note));

  function setRef(node: TextInputInstance | null) {
    input.current = node;
    if (typeof inputRef === "function") inputRef(node);
    else if (inputRef) (inputRef as { current: TextInputInstance | null }).current = node;
  }

  function pick(key: string) {
    clearTimeout(closing.current);
    picking.current = "picked";
    setFocused(false);
    input.current?.blur();
    Keyboard.dismiss();
    onPick(key);
    onBlur?.(true);
    // The phone's blur event arrives a moment later.
    setTimeout(() => {
      picking.current = "no";
    }, 300);
  }

  return (
    <Field label={hideLabel ? undefined : label} optional={optional} hint={hint} error={error} style={style}>
      <FocusRing focused={focused} error={Boolean(error)}>
        <View style={[inputBox({ focused, error: Boolean(error) }), { flexDirection: "row", alignItems: "center" }]}>
          {icon ? (
            <View style={{ paddingLeft: 16 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {icon}
            </View>
          ) : null}
          <TextInput
            ref={setRef}
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor={colors.placeholder}
            cursorColor={colors.brand600}
            selectionColor={colors.brand100}
            accessibilityLabel={label}
            accessibilityHint={open ? "Suggestions are listed below" : undefined}
            autoFocus={autoFocus}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType={returnKeyType ?? (onSubmit ? "search" : "done")}
            onSubmitEditing={() => {
              setFocused(false);
              onSubmit?.();
            }}
            onFocus={() => {
              clearTimeout(closing.current);
              setFocused(true);
              onFocus?.();
            }}
            onBlur={() => {
              if (picking.current !== "no") return;
              clearTimeout(closing.current);
              closing.current = setTimeout(() => {
                if (picking.current !== "no") return;
                setFocused(false);
                onBlur?.(false);
              }, 150);
            }}
            testID={testID}
            style={[
              typeScale.lg,
              { flex: 1, minWidth: 0, color: colors.ink, paddingLeft: icon ? 12 : 16, paddingRight: value ? 4 : 16, paddingVertical: 14, minHeight: 52, outlineStyle: "none" } as object,
            ]}
          />
          {busy ? <ActivityIndicator size="small" color={colors.brand600} style={{ marginRight: value ? 0 : 14 }} /> : null}
          {value ? (
            <Pressable
              onPress={() => {
                onChangeText("");
                input.current?.focus();
              }}
              {...clear.focusProps}
              accessibilityRole="button"
              accessibilityLabel={`Clear ${label.toLowerCase()}`}
              android_ripple={{ color: colors.pressed, borderless: true }}
              style={({ pressed }) => [
                {
                  width: touchTarget,
                  height: touchTarget,
                  marginRight: 2,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: radii.input,
                  backgroundColor: pressed ? colors.brand50 : undefined,
                },
                focusOutline(clear.focused),
              ]}
            >
              <X size={22} color={colors.inkSoft} strokeWidth={2.25} />
            </Pressable>
          ) : null}
        </View>
      </FocusRing>
      {status ? <View style={{ marginTop: 8 }}>{typeof status === "string" ? <Text color="inkSoft">{status}</Text> : status}</View> : null}

      {open ? (
        <View
          accessibilityRole="list"
          accessibilityLabel={`Suggestions for ${label.toLowerCase()}`}
          style={{ marginTop: 8, borderRadius: radii.card, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, paddingVertical: 6, overflow: "hidden", ...shadows.panel }}
        >
          {note ? (
            <View style={{ paddingHorizontal: 16, paddingVertical: 8 }}>
              {typeof note === "string" ? (
                <Text color="inkSoft">{note}</Text>
              ) : (
                note
              )}
            </View>
          ) : null}
          {sections.map((section) =>
            section.options.length ? (
              <View key={section.key}>
                {section.heading ? (
                  <Text size="sm" weight="bold" color="inkSoft" style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4 }}>
                    {section.heading}
                  </Text>
                ) : null}
                {section.options.map((o) => (
                  <Pressable
                    key={o.key}
                    onPressIn={() => {
                      picking.current = "pressing";
                    }}
                    onPressOut={() => {
                      // A press that slid away (no onPress follows): close
                      // the list as if the box had lost focus normally.
                      setTimeout(() => {
                        if (picking.current !== "pressing") return;
                        picking.current = "no";
                        if (!input.current?.isFocused()) {
                          setFocused(false);
                          onBlur?.(false);
                        }
                      }, 250);
                    }}
                    onPress={() => pick(o.key)}
                    accessibilityRole="button"
                    accessibilityLabel={o.detail ? `${o.label}, ${o.detail}` : o.label}
                    testID={testID ? `${testID}-option` : undefined}
                    android_ripple={{ color: colors.pressed }}
                    style={({ pressed }) => ({
                      minHeight: touchTarget + 8,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                      paddingHorizontal: 16,
                      paddingVertical: 8,
                      backgroundColor: pressed ? colors.brand50 : undefined,
                    })}
                  >
                    {o.icon ? (
                      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                        {o.icon}
                      </View>
                    ) : null}
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text size="lg" weight="medium" numberOfLines={2}>
                        {o.label}
                      </Text>
                      {o.detail ? (
                        <Text color="inkSoft" numberOfLines={2} style={{ lineHeight: 22 }}>
                          {o.detail}
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>
                ))}
              </View>
            ) : null,
          )}
        </View>
      ) : null}
    </Field>
  );
}
