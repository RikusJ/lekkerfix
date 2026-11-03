import { useMemo, useState, type ReactNode } from "react";
import { FlatList, Modal, Platform, Pressable, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Check, ChevronDown, Search, X } from "lucide-react-native";
import { bestSimilarity, normalize } from "@shared/fuzzy";
import { colors, gutter, radii, touchTarget, type as typeScale } from "@/lib/theme";
import { Field, FocusRing, inputBox } from "./field";
import { focusOutline, useFocusRing } from "./focus";
import { Text } from "./text";

export type SelectOption<V extends string = string> = {
  value: V;
  label: string;
  detail?: string; // a second, smaller line
  icon?: ReactNode;
  keywords?: string[]; // extra words the search matches
};

// A field that opens a full-screen list to pick one option from, with a
// search box (typos forgiven) when the list is long. The box looks like a
// TextField with a chevron.
export function Select<V extends string = string>({
  label,
  optional,
  value,
  options,
  onChange,
  placeholder = "Choose…",
  hint,
  error,
  title,
  searchable,
  searchPlaceholder = "Search",
  disabled = false,
  testID,
}: {
  label: string;
  // Adds "(optional)" after the label.
  optional?: boolean;
  value: V | null | undefined;
  options: SelectOption<V>[];
  onChange: (value: V) => void;
  placeholder?: string;
  hint?: ReactNode;
  error?: string | null;
  title?: string; // the list's heading; the label by default
  searchable?: boolean; // default: more than 8 options
  searchPlaceholder?: string;
  disabled?: boolean;
  testID?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { focused, focusProps } = useFocusRing();
  const closer = useFocusRing();
  const selected = options.find((o) => o.value === value);
  const withSearch = searchable ?? options.length > 8;

  const shown = useMemo(() => {
    const q = normalize(query);
    if (!q) return options;
    return options
      .map((o, i) => {
        const texts = [o.label, o.detail ?? "", ...(o.keywords ?? [])];
        const contains = texts.some((t) => normalize(t).includes(q));
        return { o, i, score: contains ? 1 : bestSimilarity(query, texts) };
      })
      .filter((x) => x.score >= 0.6)
      .sort((a, b) => b.score - a.score || a.i - b.i)
      .map((x) => x.o);
  }, [options, query]);

  function close() {
    setOpen(false);
    setQuery("");
  }

  return (
    <Field label={label} optional={optional} hint={hint} error={error}>
      <FocusRing focused={open || focused} error={Boolean(error)}>
        <Pressable
          onPress={() => setOpen(true)}
          {...focusProps}
          disabled={disabled}
          testID={testID}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${selected ? selected.label : "not chosen"}`}
          accessibilityHint="Opens a list to choose from"
          accessibilityState={{ disabled, expanded: open }}
          android_ripple={{ color: colors.pressed }}
          style={[inputBox({ focused: open || focused, error: Boolean(error), disabled }), { flexDirection: "row", alignItems: "center", gap: 12, paddingLeft: selected?.icon ? 14 : 16, paddingRight: 14, paddingVertical: 14 }]}
        >
          {selected?.icon ? <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{selected.icon}</View> : null}
          <Text size="lg" color={selected ? "ink" : "placeholder"} style={{ flex: 1 }} numberOfLines={2}>
            {selected ? selected.label : placeholder}
          </Text>
          <ChevronDown size={24} color={colors.ink} strokeWidth={2.25} />
        </Pressable>
      </FocusRing>

      <Modal visible={open} onRequestClose={close} animationType="slide" presentationStyle="pageSheet" statusBarTranslucent navigationBarTranslucent>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.white }} edges={["top", "bottom", "left", "right"]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: gutter, paddingRight: 8, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.line }}>
            <Text size="xl" weight="bold" accessibilityRole="header" style={{ flex: 1 }}>
              {title ?? label}
            </Text>
            <Pressable
              onPress={close}
              {...closer.focusProps}
              accessibilityRole="button"
              accessibilityLabel="Close"
              android_ripple={{ color: colors.pressed }}
              style={({ pressed }) => [
                {
                  minHeight: touchTarget,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: 14,
                  borderRadius: radii.input,
                  backgroundColor: pressed ? colors.brand50 : undefined,
                },
                focusOutline(closer.focused),
              ]}
            >
              <X size={22} color={colors.ink} strokeWidth={2.25} />
              <Text weight="bold" style={{ lineHeight: 22 }}>
                Close
              </Text>
            </Pressable>
          </View>

          {withSearch ? (
            <View style={{ padding: gutter, paddingBottom: 8 }}>
              <View style={[inputBox({}), { flexDirection: "row", alignItems: "center", paddingLeft: 14 }]}>
                <Search size={22} color={colors.inkSoft} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder={searchPlaceholder}
                  placeholderTextColor={colors.placeholder}
                  accessibilityLabel={searchPlaceholder}
                  autoCorrect={false}
                  autoFocus={Platform.OS === "web"}
                  returnKeyType="search"
                  cursorColor={colors.brand600}
                  style={[typeScale.lg, { flex: 1, minWidth: 0, color: colors.ink, paddingHorizontal: 12, paddingVertical: 14, outlineStyle: "none" } as object]}
                />
              </View>
            </View>
          ) : null}

          <FlatList
            data={shown}
            keyExtractor={(o) => o.value}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingVertical: 8 }}
            ListEmptyComponent={
              <Text color="inkSoft" align="center" style={{ padding: 24 }}>
                Nothing matches “{query.trim()}”.
              </Text>
            }
            renderItem={({ item }) => {
              const on = item.value === value;
              return (
                <Pressable
                  onPress={() => {
                    onChange(item.value);
                    close();
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  android_ripple={{ color: colors.pressed }}
                  style={({ pressed }) => ({
                    minHeight: touchTarget + 8,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    paddingHorizontal: gutter,
                    paddingVertical: 10,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.line,
                    backgroundColor: pressed ? colors.brand50 : on ? colors.brand100 : undefined,
                  })}
                >
                  {item.icon ? <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{item.icon}</View> : null}
                  <View style={{ flex: 1 }}>
                    <Text size="lg" weight={on ? "bold" : "medium"}>
                      {item.label}
                    </Text>
                    {item.detail ? <Text color="inkSoft">{item.detail}</Text> : null}
                  </View>
                  {on ? <Check size={24} color={colors.brand700} strokeWidth={2.75} /> : null}
                </Pressable>
              );
            }}
          />
        </SafeAreaView>
      </Modal>
    </Field>
  );
}
