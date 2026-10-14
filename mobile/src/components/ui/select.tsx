import { useMemo, useState, type ReactNode } from "react";
import { FlatList, Modal, Platform, Pressable, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Check, ChevronDown, Search, X } from "lucide-react-native";
import { bestSimilarity, normalize } from "@shared/fuzzy";
import { colors, gutter, radii, touchTarget, type as typeScale } from "@/lib/theme";
import { Field, FocusRing, inputBox } from "./field";
import { Text } from "./text";

export type SelectOption<V extends string = string> = {
  value: V;
  label: string;
  detail?: string; // a second, smaller line
  icon?: ReactNode;
  keywords?: string[]; // extra words the search matches
};

// A field that opens a full-screen list to pick one option from, with a
// search box (typos forgiven) when the list is long.
export function Select<V extends string = string>({
  label,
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
    <Field label={label} hint={hint} error={error}>
      <FocusRing focused={open} error={Boolean(error)}>
        <Pressable
          onPress={() => setOpen(true)}
          disabled={disabled}
          testID={testID}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${selected ? selected.label : "not chosen"}`}
          accessibilityHint="Opens a list to choose from"
          accessibilityState={{ disabled, expanded: open }}
          style={[inputBox({ focused: open, error: Boolean(error), disabled }), { flexDirection: "row", alignItems: "center", gap: 10, paddingLeft: selected?.icon ? 12 : 16, paddingRight: 12, paddingVertical: 11 }]}
        >
          {selected?.icon ? <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{selected.icon}</View> : null}
          <Text color={selected ? "ink" : "inkSoft"} style={{ flex: 1 }} numberOfLines={2}>
            {selected ? selected.label : placeholder}
          </Text>
          <ChevronDown size={20} color={colors.inkSoft} />
        </Pressable>
      </FocusRing>

      <Modal visible={open} onRequestClose={close} animationType="slide" presentationStyle="pageSheet" statusBarTranslucent navigationBarTranslucent>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.white }} edges={["top", "bottom", "left", "right"]}>
          <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: gutter, paddingRight: 4, paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: colors.line }}>
            <Text size="lg" weight="semibold" accessibilityRole="header" style={{ flex: 1 }}>
              {title ?? label}
            </Text>
            <Pressable
              onPress={close}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={({ pressed }) => ({ width: 48, height: 48, alignItems: "center", justifyContent: "center", borderRadius: radii.full, backgroundColor: pressed ? colors.pressed : undefined })}
            >
              <X size={22} color={colors.ink} />
            </Pressable>
          </View>

          {withSearch ? (
            <View style={{ padding: gutter, paddingBottom: 8 }}>
              <View style={[inputBox({}), { flexDirection: "row", alignItems: "center", paddingLeft: 14 }]}>
                <Search size={20} color={colors.inkSoft} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder={searchPlaceholder}
                  placeholderTextColor={colors.placeholder}
                  accessibilityLabel={searchPlaceholder}
                  autoCorrect={false}
                  autoFocus={Platform.OS === "web"}
                  returnKeyType="search"
                  style={[typeScale.base, { flex: 1, color: colors.ink, paddingHorizontal: 10, paddingVertical: 12, outlineStyle: "none" } as object]}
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
                  style={({ pressed }) => ({
                    minHeight: touchTarget + 8,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    paddingHorizontal: gutter,
                    paddingVertical: 10,
                    backgroundColor: pressed ? colors.pressed : on ? colors.brand50 : undefined,
                  })}
                >
                  {item.icon ? <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{item.icon}</View> : null}
                  <View style={{ flex: 1 }}>
                    <Text weight={on ? "semibold" : "medium"}>{item.label}</Text>
                    {item.detail ? (
                      <Text size="sm" color="inkSoft">
                        {item.detail}
                      </Text>
                    ) : null}
                  </View>
                  {on ? <Check size={20} color={colors.brand600} /> : null}
                </Pressable>
              );
            }}
          />
        </SafeAreaView>
      </Modal>
    </Field>
  );
}
