// Small form pieces for the business screens, like the website's
// src/app/business/ui.tsx.
import { useState, type ComponentProps, type ReactNode } from "react";
import { ActivityIndicator, Pressable, Switch, TextInput, View, type StyleProp, type ViewStyle } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { site } from "@shared/config";
import { Chips, Field, FocusRing, Notice, Text, inputBox } from "@/components/ui";
import { colors, radii, touchTarget, type as typeScale } from "@/lib/theme";

// A whole-Rand amount with the currency in front (the website's MoneyInput).
export function MoneyField({
  label,
  hint = "In Rand, whole numbers only.",
  value,
  onChange,
  error,
  placeholder,
  testID,
}: {
  label: string;
  hint?: ReactNode;
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  placeholder?: string;
  testID?: string;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <Field label={label} hint={hint} error={error}>
      <FocusRing focused={focused} error={Boolean(error)}>
        <View style={[inputBox({ focused, error: Boolean(error) }), { flexDirection: "row", alignItems: "center" }]}>
          <Text weight="medium" color="inkSoft" style={{ paddingLeft: 16 }} accessibilityElementsHidden importantForAccessibility="no">
            {site.currencySymbol}
          </Text>
          <TextInput
            value={value}
            // Digits only, like the website's pattern="[0-9 ,]*".
            onChangeText={(text) => onChange(text.replace(/[^\d]/g, ""))}
            keyboardType="number-pad"
            inputMode="numeric"
            autoComplete="off"
            maxLength={9}
            placeholder={placeholder}
            placeholderTextColor={colors.placeholder}
            accessibilityLabel={`${label}, in Rand`}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            testID={testID}
            style={[typeScale.base, { flex: 1, color: colors.ink, paddingLeft: 8, paddingRight: 16, paddingVertical: 12, minHeight: 46, outlineStyle: "none" } as object]}
          />
        </View>
      </FocusRing>
    </Field>
  );
}

// An on/off setting with a line of explanation, like the website's ticked
// boxes on a light grey card ("Show it on my page").
export function ToggleRow({
  title,
  detail,
  value,
  onChange,
  disabled,
  tone = "canvas",
  testID,
  style,
}: {
  title: string;
  detail?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  // The row's background: canvas on a white screen, white on a canvas one.
  tone?: "canvas" | "white";
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={() => onChange(!value)}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityLabel={title}
      accessibilityHint={detail}
      accessibilityState={{ checked: value, disabled }}
      testID={testID}
      style={({ pressed }) => [
        {
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          padding: 16,
          borderRadius: radii["2xl"],
          backgroundColor: pressed ? colors.pressed : tone === "white" ? colors.white : colors.canvas,
          opacity: disabled ? 0.6 : 1,
        },
        style,
      ]}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text weight="semibold">{title}</Text>
        {detail ? (
          <Text size="sm" color="inkSoft">
            {detail}
          </Text>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        // The row reads the setting out; the switch itself is a duplicate.
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        trackColor={{ false: colors.slate200, true: colors.brand500 }}
        thumbColor={colors.white}
        ios_backgroundColor={colors.slate200}
      />
    </Pressable>
  );
}

// Chips for a choice whose options each have a line of explanation (the
// website's ChoiceCards): the picked option's line shows underneath.
export function HintChips<V extends string>({
  label,
  options,
  value,
  onChange,
  error,
}: {
  label: string;
  options: { value: V; label: string; hint: string }[];
  value: V;
  onChange: (value: V) => void;
  error?: string | null;
}) {
  const picked = options.find((o) => o.value === value);
  return (
    <View style={{ gap: 8 }}>
      <Chips label={label} options={options} value={value} onChange={(v) => v && onChange(v)} required error={error} />
      {picked ? (
        <Text size="sm" color="inkSoft" accessibilityLiveRegion="polite">
          {picked.hint}
        </Text>
      ) : null}
    </View>
  );
}

// Section headings inside a long form (the website's <legend>s).
export function FormSection({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 4 }}>
        <Text size="lg" weight="semibold" accessibilityRole="header">
          {title}
        </Text>
        {intro ? (
          <Text size="sm" color="inkSoft">
            {intro}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

// A line of text that works as a link ("Forgot your password?").
export function TextLink({
  children,
  onPress,
  testID,
  style,
}: {
  children: ReactNode;
  onPress: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      testID={testID}
      hitSlop={8}
      style={({ pressed }) => [{ alignSelf: "flex-start", minHeight: 32, justifyContent: "center", opacity: pressed ? 0.6 : 1 }, style]}
    >
      <Text size="sm" weight="semibold" color="brand700">
        {children}
      </Text>
    </Pressable>
  );
}

// A round button with just an icon, such as "Move up". The label is read
// out instead.
export function IconButton({
  icon: Icon,
  label,
  onPress,
  disabled,
  busy,
  tone = "ink",
  testID,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  tone?: "ink" | "danger";
  testID?: string;
}) {
  const color = tone === "danger" ? colors.red700 : colors.ink;
  const inactive = disabled || busy;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy }}
      testID={testID}
      style={({ pressed }) => ({
        width: touchTarget,
        height: touchTarget,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: radii.full,
        borderWidth: 1,
        borderColor: tone === "danger" ? colors.red200 : colors.line,
        backgroundColor: pressed ? (tone === "danger" ? colors.red50 : colors.canvas) : colors.white,
        opacity: disabled ? 0.4 : 1,
      })}
    >
      {busy ? <ActivityIndicator size="small" color={color} /> : <Icon size={18} color={color} />}
    </Pressable>
  );
}

// A Notice on a light grey (canvas) screen: the plain kind gets a white box,
// since its own grey wouldn't show.
export function CanvasNotice({ tone = "info", style, ...props }: ComponentProps<typeof Notice>) {
  return (
    <Notice
      tone={tone}
      style={[tone === "info" ? { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line } : null, style]}
      {...props}
    />
  );
}
