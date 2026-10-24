// Small form pieces for the business screens, like the website's
// src/app/business/ui.tsx.
import { useCallback, useRef, useState, type ComponentProps, type ReactNode, type Ref, type RefObject } from "react";
import { Pressable, Switch, TextInput, View, type ScrollView, type StyleProp, type ViewStyle } from "react-native";
import { useNavigation } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { site } from "@shared/config";
import { Button, Chips, Field, FocusRing, Heading, Notice, Text, confirm, focusOutline, inputBox, useFocusRing } from "@/components/ui";
import { colors, radii, touchTarget, type as typeScale } from "@/lib/theme";

// A whole-Rand amount with the currency in front (the website's MoneyInput).
// Figures are tabular, so prices line up.
export function MoneyField({
  label,
  optional,
  hint = "In Rand, whole numbers only.",
  value,
  onChange,
  error,
  placeholder,
  inputRef,
  testID,
}: {
  label: string;
  optional?: boolean;
  hint?: ReactNode;
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  placeholder?: string;
  inputRef?: Ref<TextInput>;
  testID?: string;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <Field label={label} optional={optional} hint={hint} error={error}>
      <FocusRing focused={focused} error={Boolean(error)}>
        <View style={[inputBox({ focused, error: Boolean(error) }), { flexDirection: "row", alignItems: "center" }]}>
          <Text size="lg" weight="bold" color="inkSoft" style={{ paddingLeft: 16 }} accessibilityElementsHidden importantForAccessibility="no">
            {site.currencySymbol}
          </Text>
          <TextInput
            ref={inputRef}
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
            accessibilityHint={typeof hint === "string" ? hint : undefined}
            cursorColor={colors.brand600}
            selectionColor={colors.brand100}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            testID={testID}
            style={[
              typeScale.lg,
              {
                flex: 1,
                minWidth: 0,
                color: colors.ink,
                fontVariant: ["tabular-nums"],
                paddingLeft: 8,
                paddingRight: 16,
                paddingVertical: 14,
                minHeight: 52,
                outlineStyle: "none",
              } as object,
            ]}
          />
        </View>
      </FocusRing>
    </Field>
  );
}

// An on/off setting with a line of explanation, like the website's ticked
// boxes ("Show it on my page"). The whole row is one switch, and it says
// "On" or "Off" in words beside the switch.
export function ToggleRow({
  title,
  detail,
  value,
  onChange,
  disabled,
  tone: _tone,
  testID,
  style,
}: {
  title: string;
  detail?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  // Kept for the screens that pass it: the row is white with a tappable
  // edge on every background now.
  tone?: "canvas" | "white";
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { focused, focusProps } = useFocusRing();
  return (
    <Pressable
      onPress={() => onChange(!value)}
      disabled={disabled}
      {...focusProps}
      accessibilityRole="switch"
      accessibilityLabel={title}
      accessibilityHint={detail}
      accessibilityState={{ checked: value, disabled }}
      android_ripple={{ color: colors.pressed }}
      testID={testID}
      style={({ pressed }) => [
        {
          minHeight: touchTarget + 16,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingVertical: 12,
          paddingHorizontal: 16,
          borderRadius: radii.card,
          borderWidth: 2,
          borderColor: pressed ? colors.ink : colors.lineStrong,
          backgroundColor: pressed ? colors.brand50 : colors.white,
          opacity: disabled ? 0.6 : 1,
        },
        focusOutline(focused),
        style,
      ]}
    >
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text size="lg" weight="bold">
          {title}
        </Text>
        {detail ? <Text color="inkSoft">{detail}</Text> : null}
      </View>
      <OnOff value={value} />
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        // The row reads the setting out; the switch itself is a duplicate.
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        {...switchColors}
      />
    </Pressable>
  );
}

// The switch's colours: an ember track when on, a visible brown one when off.
export const switchColors = {
  trackColor: { false: colors.lineStrong, true: colors.brand600 },
  thumbColor: colors.white,
  // react-native-web paints the "on" thumb teal unless told otherwise.
  activeThumbColor: colors.white,
  ios_backgroundColor: colors.lineStrong,
} as const;

// "On" or "Off" beside a switch, so the setting never shows by colour alone.
export function OnOff({ value }: { value: boolean }) {
  return (
    <Text weight="bold" color={value ? "ink" : "inkSoft"} accessibilityElementsHidden importantForAccessibility="no">
      {value ? "On" : "Off"}
    </Text>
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
        <Text color="inkSoft" accessibilityLiveRegion="polite">
          {picked.hint}
        </Text>
      ) : null}
    </View>
  );
}

// Section headings inside a long form (the website's <legend>s).
export function FormSection({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 20 }}>
      <View style={{ gap: 4 }}>
        <Heading size="xl">{title}</Heading>
        {intro ? <Text color="inkSoft">{intro}</Text> : null}
      </View>
      {children}
    </View>
  );
}

// A line of text that works as a link ("Forgot your password?"): the kit's
// underlined ghost button, 48dp tall.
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
    <Button variant="ghost" onPress={onPress} testID={testID} style={[{ marginHorizontal: -12 }, style]}>
      {children}
    </Button>
  );
}

// A Notice on a cream screen. The kit's notices show on cream now, so this
// is the Notice itself; kept for the screens that use the name.
export function CanvasNotice(props: ComponentProps<typeof Notice>) {
  return <Notice {...props} />;
}

export type FormFocus = ReturnType<typeof useFormFocus>;

// Takes the screen to the first field with a problem after a press that
// found some: scrolls it into view and, for a text box, puts the cursor in
// it. Also scrolls to a message (such as a server error) by its key.
//
//   const focus = useFormFocus();
//   <Screen scrollRef={focus.scrollRef}>
//     <View ref={focus.at("price")}><MoneyField inputRef={focus.input("price")} ... /></View>
//   if (!focus.first(errors, ["price", "message"])) send();
export function useFormFocus(scrollRef?: RefObject<ScrollView | null>) {
  const own = useRef<ScrollView>(null);
  const scroll = scrollRef ?? own;
  const views = useRef(new Map<string, View>());
  const inputs = useRef(new Map<string, TextInput>());
  // One ref function per key, so React doesn't detach and attach every render.
  const viewRefs = useRef(new Map<string, (node: View | null) => void>());
  const inputRefs = useRef(new Map<string, (node: TextInput | null) => void>());

  const at = useCallback((key: string) => {
    let ref = viewRefs.current.get(key);
    if (!ref) {
      ref = (node) => (node ? views.current.set(key, node) : views.current.delete(key));
      viewRefs.current.set(key, ref);
    }
    return ref;
  }, []);

  const input = useCallback((key: string) => {
    let ref = inputRefs.current.get(key);
    if (!ref) {
      ref = (node) => (node ? inputs.current.set(key, node) : inputs.current.delete(key));
      inputRefs.current.set(key, ref);
    }
    return ref;
  }, []);

  const show = useCallback(
    (key: string) => {
      const view = views.current.get(key);
      // getInnerViewRef is on every ScrollView (native and web) but missing
      // from React Native's older typings.
      const content = (scroll.current as unknown as { getInnerViewRef?: () => View | null } | null)?.getInnerViewRef?.();
      // After the error messages have rendered, so the place is right.
      setTimeout(() => {
        inputs.current.get(key)?.focus();
        if (view && content) {
          view.measureLayout(
            content,
            (_x, y) => scroll.current?.scrollTo({ y: Math.max(0, y - 24), animated: true }),
            () => {},
          );
        }
      }, 50);
    },
    [scroll],
  );

  // Moves to the first of `order` with an error (or any error). True when
  // there was one.
  const first = useCallback(
    (errors: Record<string, string>, order: string[]) => {
      const key = order.find((k) => errors[k]) ?? Object.keys(errors).find((k) => errors[k]);
      if (key) show(key);
      return Boolean(key);
    },
    [show],
  );

  return { scrollRef: scroll, at, input, show, first };
}

// What a form says above its button when the press found problems.
export function problemsText(errors: Record<string, string>) {
  const n = Object.values(errors).filter(Boolean).length;
  return n === 1 ? "Please fix the field marked above." : `Please fix the ${n} fields marked above.`;
}

// Asks before leaving a form with changes that aren't saved: the header's
// Back, Android's back button and Cancel all come through here. Call the
// returned function just before leaving on purpose, such as after saving.
export function useLeaveGuard(dirty: boolean) {
  const navigation = useNavigation();
  const allowed = useRef(false);
  usePreventRemove(dirty, ({ data }) => {
    if (allowed.current) {
      navigation.dispatch(data.action);
      return;
    }
    void confirm({
      title: "Leave without saving?",
      message: "The changes you made here will be lost.",
      confirmText: "Leave",
      cancelText: "Keep editing",
      destructive: true,
    }).then((sure) => {
      if (sure) navigation.dispatch(data.action);
    });
  });
  return useCallback(() => {
    allowed.current = true;
  }, []);
}
